import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import { randomUUID } from 'crypto';
import { PerformanceScorecardService } from './performance-scorecard.service';

export class ExecutiveCommandCenterService {
    
    // --- SNAPSHOT GENERATION ---
    public static async generateExecutiveSnapshots(snapshotDateStr?: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const adminUser: AppUser = { id: randomUUID(), role: 'ADMIN' as any };
            const timezoneOffset = `AT TIME ZONE 'America/New_York'`;
            
            // If snapshotDateStr is not provided, use today in NY time
            let snapshotDate = snapshotDateStr;
            if (!snapshotDate) {
                const { rows } = await client.query(`SELECT (NOW() ${timezoneOffset})::date as sd`);
                snapshotDate = rows[0].sd;
            }

            const filters = { issue_date_to: snapshotDate };
            // Note: WindowType 'CUSTOM' with issue_date_to only creates a Lifetime-to-date snapshot as of the snapshot date.
            
            // 1. Generate Agents First
            const agentCards = await PerformanceScorecardService.getProducerScorecards(adminUser, filters, 'GLOBAL', 'CUSTOM');
            for (const ag of agentCards) {
                if (ag.grouping_id && ag.organization_id) await this.insertMetrics(client, snapshotDate as string, 'AGENT', [ag], ag.organization_id, ag.grouping_id);
            }

            // 2. Generate Managers
            const mgrCards = await PerformanceScorecardService.getManagerScorecards(adminUser, filters, 'GLOBAL', 'CUSTOM');
            for (const mgr of mgrCards) {
                if (mgr.grouping_id && mgr.organization_id) await this.insertMetrics(client, snapshotDate as string, 'MANAGER', [mgr], mgr.organization_id, mgr.grouping_id);
            }

            // 3. Generate Orgs
            const orgCards = await PerformanceScorecardService.getAgencyScorecards(adminUser, filters, 'GLOBAL', 'CUSTOM');
            for (const org of orgCards) {
                if (org.grouping_id) await this.insertMetrics(client, snapshotDate as string, 'ORG', [org], org.grouping_id, null);
            }

            // 4. Generate Global
            const globalCards = await PerformanceScorecardService.getPerformanceOverview(adminUser, filters, 'GLOBAL', 'CUSTOM');
            await this.insertMetrics(client, snapshotDate as string, 'GLOBAL', [globalCards], null, null);

            // 5. Generate Benchmarks
            await this.generateBenchmarks(client, snapshotDate as string);

            await client.query('COMMIT');
            return { ok: true, snapshotDate };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    private static async insertMetrics(client: any, snapshotDate: string, scopeType: string, cards: any[], orgId: string | null, targetUserId: string | null) {
        if (!cards || cards.length === 0) return;
        const row = cards[0]; // For org/mgr/agent there is exactly 1 row per grouping_id. For global there is 1 row total.

        let activeProducerCount = 0;
        let activeAgencyCount = 0;

        if (scopeType === 'GLOBAL') {
            const { rows } = await client.query(`
                SELECT COUNT(DISTINCT target_user_id) as producers, COUNT(DISTINCT organization_id) as agencies
                FROM executive_metric_snapshots
                WHERE snapshot_date = $1 AND scope_type = 'AGENT' AND (issued_policies > 0 OR placed_policies > 0 OR gross_commission > 0)
            `, [snapshotDate]);
            activeProducerCount = parseInt(rows[0].producers, 10);
            activeAgencyCount = parseInt(rows[0].agencies, 10);
        } else if (scopeType === 'ORG') {
            const { rows } = await client.query(`
                SELECT COUNT(DISTINCT target_user_id) as producers
                FROM executive_metric_snapshots
                WHERE snapshot_date = $1 AND scope_type = 'AGENT' AND organization_id = $2 AND (issued_policies > 0 OR placed_policies > 0 OR gross_commission > 0)
            `, [snapshotDate, orgId]);
            activeProducerCount = parseInt(rows[0].producers, 10);
        } else if (scopeType === 'MANAGER') {
            const { rows } = await client.query(`
                WITH RECURSIVE downline AS (
                    SELECT id FROM users WHERE id = $2
                    UNION
                    SELECT u.id FROM users u INNER JOIN downline d ON u.manager_id = d.id
                )
                SELECT COUNT(DISTINCT ems.target_user_id) as producers
                FROM executive_metric_snapshots ems
                INNER JOIN downline d ON ems.target_user_id = d.id
                WHERE ems.snapshot_date = $1 AND ems.scope_type = 'AGENT' AND ems.organization_id = $3 AND (ems.issued_policies > 0 OR ems.placed_policies > 0 OR ems.gross_commission > 0)
            `, [snapshotDate, targetUserId, orgId]);
            activeProducerCount = parseInt(rows[0].producers, 10);
        }

        const netAfterChargebacks = parseFloat(row.paid_commission || '0') - parseFloat(row.total_reversal_amount || '0') + parseFloat(row.total_recovered_amount || '0');
        const netAfterChargebacksAndSpend = netAfterChargebacks - parseFloat(row.allocated_ad_spend || '0');
        
        let revenuePerAgent = 0;
        if (scopeType === 'GLOBAL' && activeProducerCount > 0) revenuePerAgent = netAfterChargebacks / activeProducerCount;
        else if (scopeType === 'ORG' && activeProducerCount > 0) revenuePerAgent = netAfterChargebacks / activeProducerCount;
        else if (scopeType === 'MANAGER' && activeProducerCount > 0) revenuePerAgent = netAfterChargebacks / activeProducerCount;
        else if (scopeType === 'AGENT') revenuePerAgent = netAfterChargebacks;

        let conflictTarget = '';
        if (scopeType === 'GLOBAL') conflictTarget = "(snapshot_date) WHERE scope_type = 'GLOBAL'";
        else if (scopeType === 'ORG') conflictTarget = "(snapshot_date, organization_id) WHERE scope_type = 'ORG'";
        else if (scopeType === 'MANAGER') conflictTarget = "(snapshot_date, organization_id, target_user_id) WHERE scope_type = 'MANAGER'";
        else if (scopeType === 'AGENT') conflictTarget = "(snapshot_date, organization_id, target_user_id) WHERE scope_type = 'AGENT'";

        await client.query(`
            INSERT INTO executive_metric_snapshots (
                snapshot_date, scope_type, organization_id, target_user_id,
                issued_policies, placed_policies, active_in_force,
                persistency_30, persistency_60, persistency_90,
                gross_commission, paid_commission, allocated_ad_spend,
                cpa_issued, cpa_placed,
                total_reversal_amount, total_recovered_amount, outstanding_chargeback_amount,
                net_after_chargebacks, net_after_chargebacks_and_spend,
                chargeback_case_count, chargeback_case_rate, chargeback_reversal_rate,
                unpaid_payout_exposure, open_case_count, unresolved_requirements_count,
                revenue_per_agent, active_producer_count, active_agency_count
            ) VALUES (
                $1, $2, $3, $4,
                $5, $6, $7,
                $8, $9, $10,
                $11, $12, $13,
                $14, $15,
                $16, $17, $18,
                $19, $20,
                $21, $22, $23,
                $24, $25, $26,
                $27, $28, $29
            )
            ON CONFLICT ${conflictTarget} DO UPDATE SET
                issued_policies = EXCLUDED.issued_policies,
                placed_policies = EXCLUDED.placed_policies,
                active_in_force = EXCLUDED.active_in_force,
                persistency_30 = EXCLUDED.persistency_30,
                persistency_60 = EXCLUDED.persistency_60,
                persistency_90 = EXCLUDED.persistency_90,
                gross_commission = EXCLUDED.gross_commission,
                paid_commission = EXCLUDED.paid_commission,
                allocated_ad_spend = EXCLUDED.allocated_ad_spend,
                cpa_issued = EXCLUDED.cpa_issued,
                cpa_placed = EXCLUDED.cpa_placed,
                total_reversal_amount = EXCLUDED.total_reversal_amount,
                total_recovered_amount = EXCLUDED.total_recovered_amount,
                outstanding_chargeback_amount = EXCLUDED.outstanding_chargeback_amount,
                net_after_chargebacks = EXCLUDED.net_after_chargebacks,
                net_after_chargebacks_and_spend = EXCLUDED.net_after_chargebacks_and_spend,
                chargeback_case_count = EXCLUDED.chargeback_case_count,
                chargeback_case_rate = EXCLUDED.chargeback_case_rate,
                chargeback_reversal_rate = EXCLUDED.chargeback_reversal_rate,
                unpaid_payout_exposure = EXCLUDED.unpaid_payout_exposure,
                open_case_count = EXCLUDED.open_case_count,
                unresolved_requirements_count = EXCLUDED.unresolved_requirements_count,
                revenue_per_agent = EXCLUDED.revenue_per_agent,
                active_producer_count = EXCLUDED.active_producer_count,
                active_agency_count = EXCLUDED.active_agency_count,
                created_at = NOW()
        `, [
            snapshotDate, scopeType, orgId, targetUserId,
            row.issued_policies || 0, row.placed_policies || 0, row.active_in_force || 0,
            row.persistency_30 || 0, row.persistency_60 || 0, row.persistency_90 || 0,
            row.gross_commission || 0, row.paid_commission || 0, row.allocated_ad_spend || 0,
            row.cpa_issued || 0, row.cpa_placed || 0,
            row.total_reversal_amount || 0, row.total_recovered_amount || 0, row.outstanding_chargeback_amount || 0,
            netAfterChargebacks, netAfterChargebacksAndSpend,
            row.chargeback_case_count || 0, row.chargeback_case_rate || 0, row.chargeback_reversal_rate || 0,
            row.unpaid_payout_exposure || 0, row.open_case_count || 0, row.unresolved_requirements_count || 0,
            revenuePerAgent, activeProducerCount, activeAgencyCount
        ]);
    }

    private static async generateBenchmarks(client: any, snapshotDate: string) {
        // We will calculate percentiles for key metrics across the network and orgs
        const metricKeys = ['cpa_placed', 'persistency_90', 'chargeback_reversal_rate', 'net_after_chargebacks_and_spend', 'revenue_per_agent'];

        // 1. Network Benchmarks (comparing ORGs)
        for (const m of metricKeys) {
            await client.query(`
                INSERT INTO executive_benchmark_snapshots (snapshot_date, benchmark_type, organization_id, metric_key, avg_value, median_value, p75_value, p90_value)
                SELECT 
                    $1, 'NETWORK', NULL, $2,
                    COALESCE(AVG(${m}), 0),
                    COALESCE(percentile_cont(0.50) WITHIN GROUP (ORDER BY ${m}), 0),
                    COALESCE(percentile_cont(0.75) WITHIN GROUP (ORDER BY ${m}), 0),
                    COALESCE(percentile_cont(0.90) WITHIN GROUP (ORDER BY ${m}), 0)
                FROM executive_metric_snapshots
                WHERE snapshot_date = $1 AND scope_type = 'ORG' AND placed_policies > 0
                ON CONFLICT (snapshot_date, metric_key) WHERE benchmark_type = 'NETWORK' DO UPDATE SET
                    avg_value = EXCLUDED.avg_value,
                    median_value = EXCLUDED.median_value,
                    p75_value = EXCLUDED.p75_value,
                    p90_value = EXCLUDED.p90_value,
                    created_at = NOW()
            `, [snapshotDate, m]);
        }

        // 2. ORG Benchmarks (comparing AGENTS within an ORG)
        // For each org, compute agent percentiles
        for (const m of metricKeys) {
            await client.query(`
                WITH primary_memberships AS (
                    SELECT DISTINCT ON (user_id) user_id, organization_id
                    FROM organization_memberships
                    WHERE is_primary = true
                    ORDER BY user_id, organization_id
                )
                INSERT INTO executive_benchmark_snapshots (snapshot_date, benchmark_type, organization_id, metric_key, avg_value, median_value, p75_value, p90_value)
                SELECT 
                    $1, 'ORG', om.organization_id, $2,
                    COALESCE(AVG(ems.${m}), 0),
                    COALESCE(percentile_cont(0.50) WITHIN GROUP (ORDER BY ems.${m}), 0),
                    COALESCE(percentile_cont(0.75) WITHIN GROUP (ORDER BY ems.${m}), 0),
                    COALESCE(percentile_cont(0.90) WITHIN GROUP (ORDER BY ems.${m}), 0)
                FROM executive_metric_snapshots ems
                INNER JOIN primary_memberships om ON ems.target_user_id = om.user_id
                WHERE ems.snapshot_date = $1 AND ems.scope_type = 'AGENT' AND ems.placed_policies > 0
                GROUP BY om.organization_id
                ON CONFLICT (snapshot_date, organization_id, metric_key) WHERE benchmark_type = 'ORG' DO UPDATE SET
                    avg_value = EXCLUDED.avg_value,
                    median_value = EXCLUDED.median_value,
                    p75_value = EXCLUDED.p75_value,
                    p90_value = EXCLUDED.p90_value,
                    created_at = NOW()
            `, [snapshotDate, m]);
        }

        // 3. MANAGER_GROUP Benchmarks (comparing AGENTS within a MANAGER's downline)
        for (const m of metricKeys) {
            await client.query(`
                WITH primary_memberships AS (
                    SELECT DISTINCT ON (user_id) user_id, organization_id
                    FROM organization_memberships
                    WHERE is_primary = true
                    ORDER BY user_id, organization_id
                )
                INSERT INTO executive_benchmark_snapshots (snapshot_date, benchmark_type, organization_id, target_user_id, metric_key, avg_value, median_value, p75_value, p90_value)
                SELECT 
                    $1, 'MANAGER_GROUP', om.organization_id, u.manager_id, $2,
                    COALESCE(AVG(ems.${m}), 0),
                    COALESCE(percentile_cont(0.50) WITHIN GROUP (ORDER BY ems.${m}), 0),
                    COALESCE(percentile_cont(0.75) WITHIN GROUP (ORDER BY ems.${m}), 0),
                    COALESCE(percentile_cont(0.90) WITHIN GROUP (ORDER BY ems.${m}), 0)
                FROM executive_metric_snapshots ems
                INNER JOIN users u ON ems.target_user_id = u.id
                INNER JOIN primary_memberships om ON u.id = om.user_id
                WHERE ems.snapshot_date = $1 AND ems.scope_type = 'AGENT' AND ems.placed_policies > 0 AND u.manager_id IS NOT NULL
                GROUP BY om.organization_id, u.manager_id
                ON CONFLICT (snapshot_date, organization_id, target_user_id, metric_key) WHERE benchmark_type = 'MANAGER_GROUP' DO UPDATE SET
                    avg_value = EXCLUDED.avg_value,
                    median_value = EXCLUDED.median_value,
                    p75_value = EXCLUDED.p75_value,
                    p90_value = EXCLUDED.p90_value,
                    created_at = NOW()
            `, [snapshotDate, m]);
        }
    }

    // --- READ METHODS ---
    public static async getExecutiveOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        let targetType = 'GLOBAL';
        if (scopeType === 'ORG_DOWNLINE') targetType = 'ORG';
        else if (scopeType === 'MANAGER_DOWNLINE') targetType = 'MANAGER';
        else if (scopeType === 'SELF_ONLY') targetType = 'AGENT';

        let params: any[] = [targetType];
        if (targetType === 'ORG') params.push(user.organization_id);
        if (targetType === 'MANAGER' || targetType === 'AGENT') {
            params.push(user.organization_id);
            params.push(user.id);
        }

        let dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }

        const { rows } = await pool.query(`
            SELECT * FROM executive_metric_snapshots 
            WHERE scope_type = $1 
            ${dateFilter}
            ${targetType === 'ORG' ? 'AND organization_id = $2' : ''}
            ${targetType === 'MANAGER' || targetType === 'AGENT' ? 'AND organization_id = $2 AND target_user_id = $3' : ''}
            ORDER BY snapshot_date DESC LIMIT 1
        `, params);

        return rows.length > 0 ? rows[0] : null;
    }

    public static async getTrendSeries(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        let targetType = 'GLOBAL';
        if (scopeType === 'ORG_DOWNLINE') targetType = 'ORG';
        else if (scopeType === 'MANAGER_DOWNLINE') targetType = 'MANAGER';
        else if (scopeType === 'SELF_ONLY') targetType = 'AGENT';

        let params: any[] = [targetType];
        if (targetType === 'ORG') params.push(user.organization_id);
        if (targetType === 'MANAGER' || targetType === 'AGENT') {
            params.push(user.organization_id);
            params.push(user.id);
        }

        let dateFilter = '';
        if (filters?.issue_date_from) {
            params.push(filters.issue_date_from);
            dateFilter += ` AND snapshot_date >= $${params.length}`;
        }
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter += ` AND snapshot_date <= $${params.length}`;
        }

        const { rows } = await pool.query(`
            SELECT * FROM executive_metric_snapshots 
            WHERE scope_type = $1 
            ${dateFilter}
            ${targetType === 'ORG' ? 'AND organization_id = $2' : ''}
            ${targetType === 'MANAGER' || targetType === 'AGENT' ? 'AND organization_id = $2 AND target_user_id = $3' : ''}
            ORDER BY snapshot_date ASC
        `, params);

        return rows;
    }

    public static async getAgencyBenchmarks(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE') {
        if (scopeType !== 'GLOBAL') return []; // Only GLOBAL sees multiple agencies to rank

        const params: any[] = [];
        let dateFilter = `AND ems.snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = 'ORG')`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND ems.snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = 'ORG' AND snapshot_date <= $${params.length})`;
        }

        const { rows } = await pool.query(`
            SELECT o.name as agency_name, ems.* 
            FROM executive_metric_snapshots ems
            LEFT JOIN organizations o ON ems.organization_id = o.id
            WHERE ems.scope_type = 'ORG'
            ${dateFilter}
            ORDER BY ems.net_after_chargebacks_and_spend DESC
        `, params);
        return rows;
    }

    public static async getManagerBenchmarks(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE') {
        const params: any[] = [];
        let where = 'ems.scope_type = $$MANAGER$$';
        
        if (scopeType === 'ORG_DOWNLINE') {
            params.push(user.organization_id);
            where += ` AND u.id IN (SELECT user_id FROM organization_memberships WHERE organization_id = $${params.length})`;
        }

        let dateFilter = `AND ems.snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = 'MANAGER')`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND ems.snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = 'MANAGER' AND snapshot_date <= $${params.length})`;
        }

        const { rows } = await pool.query(`
            SELECT u.first_name, u.last_name, ems.* 
            FROM executive_metric_snapshots ems
            INNER JOIN users u ON ems.target_user_id = u.id
            WHERE ${where.replace('$$MANAGER$$', "'MANAGER'")}
            ${dateFilter}
            ORDER BY ems.net_after_chargebacks_and_spend DESC
        `, params);
        return rows;
    }

    public static async getProducerBenchmarks(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const params: any[] = [];
        let where = 'ems.scope_type = $$AGENT$$';
        
        if (scopeType === 'ORG_DOWNLINE') {
            params.push(user.organization_id);
            where += ` AND u.id IN (SELECT user_id FROM organization_memberships WHERE organization_id = $${params.length})`;
        } else if (scopeType === 'MANAGER_DOWNLINE') {
            params.push(user.id);
            params.push(user.organization_id);
            where += ` AND u.id IN (
                WITH RECURSIVE downline AS (
                    SELECT id FROM users WHERE id = $${params.length - 1}
                    UNION
                    SELECT u.id FROM users u INNER JOIN downline d ON u.manager_id = d.id
                )
                SELECT d.id FROM downline d INNER JOIN organization_memberships om ON d.id = om.user_id WHERE om.organization_id = $${params.length}
            )`;
        }

        let dateFilter = `AND ems.snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = 'AGENT')`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND ems.snapshot_date = (SELECT MAX(snapshot_date) FROM executive_metric_snapshots WHERE scope_type = 'AGENT' AND snapshot_date <= $${params.length})`;
        }

        const { rows } = await pool.query(`
            SELECT u.first_name, u.last_name, ems.* 
            FROM executive_metric_snapshots ems
            INNER JOIN users u ON ems.target_user_id = u.id
            WHERE ${where.replace('$$AGENT$$', "'AGENT'")}
            ${dateFilter}
            ORDER BY ems.net_after_chargebacks_and_spend DESC
            LIMIT 100
        `, params);
        return rows;
    }

    public static async getRevenueQualityBreakdown(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const overview = await this.getExecutiveOverview(user, filters, scopeType);
        return overview;
    }

    public static async getConcentrationRisk(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE') {
        // Concentration Risk: Top 1/5/10 share of total net revenue
        if (scopeType === 'GLOBAL') {
            const orgs = await this.getAgencyBenchmarks(user, filters, 'GLOBAL');
            const totalNet = orgs.reduce((sum, o) => sum + parseFloat(o.net_after_chargebacks_and_spend), 0);
            
            const top1 = orgs.slice(0, 1).reduce((sum, o) => sum + parseFloat(o.net_after_chargebacks_and_spend), 0);
            const top5 = orgs.slice(0, 5).reduce((sum, o) => sum + parseFloat(o.net_after_chargebacks_and_spend), 0);
            const top10 = orgs.slice(0, 10).reduce((sum, o) => sum + parseFloat(o.net_after_chargebacks_and_spend), 0);
            
            return {
                total_net: totalNet,
                top_1_share: totalNet > 0 ? top1 / totalNet : 0,
                top_5_share: totalNet > 0 ? top5 / totalNet : 0,
                top_10_share: totalNet > 0 ? top10 / totalNet : 0,
                entity_type: 'AGENCY'
            };
        } else if (scopeType === 'ORG_DOWNLINE') {
            const agents = await this.getProducerBenchmarks(user, filters, 'ORG_DOWNLINE');
            const totalNet = agents.reduce((sum, a) => sum + parseFloat(a.net_after_chargebacks_and_spend), 0);
            
            const top1 = agents.slice(0, 1).reduce((sum, a) => sum + parseFloat(a.net_after_chargebacks_and_spend), 0);
            const top5 = agents.slice(0, 5).reduce((sum, a) => sum + parseFloat(a.net_after_chargebacks_and_spend), 0);
            const top10 = agents.slice(0, 10).reduce((sum, a) => sum + parseFloat(a.net_after_chargebacks_and_spend), 0);
            
            return {
                total_net: totalNet,
                top_1_share: totalNet > 0 ? top1 / totalNet : 0,
                top_5_share: totalNet > 0 ? top5 / totalNet : 0,
                top_10_share: totalNet > 0 ? top10 / totalNet : 0,
                entity_type: 'AGENT'
            };
        }
        return null;
    }

    public static async getCohortEconomics(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const params: any[] = [];
        let whereClause = '1=1';

        if (scopeType === 'GLOBAL') {
            whereClause = '1=1';
        } else if (scopeType === 'ORG_DOWNLINE') {
            params.push(user.organization_id);
            whereClause = `su.organization_id = $${params.length}`;
        } else if (scopeType === 'MANAGER_DOWNLINE') {
            params.push(user.id);
            params.push(user.organization_id);
            whereClause = `su.agent_id IN (
                WITH RECURSIVE downline AS (
                    SELECT id FROM users WHERE id = $${params.length - 1}
                    UNION
                    SELECT u.id FROM users u INNER JOIN downline d ON u.manager_id = d.id
                )
                SELECT id FROM downline
            ) AND su.organization_id = $${params.length}`;
        } else if (scopeType === 'SELF_ONLY') {
            params.push(user.id);
            whereClause = `su.agent_id = $${params.length}`;
        }

        const timezoneOffset = `AT TIME ZONE 'America/New_York'`;

        let policyDateFilter = '';
        if (filters?.issue_date_from) {
            params.push(filters.issue_date_from);
            policyDateFilter += ` AND p.effective_date >= $${params.length}`;
        }
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            policyDateFilter += ` AND p.effective_date <= $${params.length}`;
        }

        const { rows } = await pool.query(`
            WITH scoped_users AS (
                SELECT u.id as agent_id, om.organization_id
                FROM users u
                LEFT JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
            ),
            cohorts AS (
                SELECT 
                    to_char((p.effective_date::timestamp ${timezoneOffset}), 'YYYY-MM') as cohort_month,
                    COUNT(DISTINCT p.id) as issued_policies,
                    COUNT(DISTINCT p.id) FILTER (WHERE p.retention_status IN ('IN_FORCE', 'LAPSED', 'CANCELLED')) as placed_policies,
                    SUM(COALESCE(ce.gross_commission, 0)) as gross_commission,
                    SUM(COALESCE(cbe.reversal_amount, 0)) as total_reversal_amount
                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                LEFT JOIN (
                    SELECT policy_id, SUM(estimated_commission) as gross_commission 
                    FROM policy_commissions 
                    GROUP BY policy_id
                ) ce ON p.id = ce.policy_id
                LEFT JOIN (
                    SELECT cc.policy_id, SUM(ce2.amount) as reversal_amount 
                    FROM chargeback_cases cc
                    INNER JOIN chargeback_entries ce2 ON cc.id = ce2.chargeback_case_id
                    WHERE ce2.entry_type = 'REVERSAL' 
                    GROUP BY cc.policy_id
                ) cbe ON p.id = cbe.policy_id
                WHERE ${whereClause} AND p.effective_date IS NOT NULL ${policyDateFilter}
                GROUP BY to_char((p.effective_date::timestamp ${timezoneOffset}), 'YYYY-MM')
            )
            SELECT * FROM cohorts ORDER BY cohort_month DESC
        `, params);

        return rows;
    }

    private static buildScopeWhere(user: AppUser, scopeType: string, params: any[]) {
        let query = '1=1';
        if (scopeType === 'ORG_DOWNLINE') {
            params.push(user.organization_id);
            query = `organization_id = $${params.length}`;
        } else if (scopeType === 'MANAGER_DOWNLINE' || scopeType === 'SELF_ONLY') {
            params.push(user.organization_id);
            params.push(user.id);
            query = `organization_id = $${params.length - 1} AND target_user_id = $${params.length}`;
        }
        return { query, queryParams: params };
    }
}
