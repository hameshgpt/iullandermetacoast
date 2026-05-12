import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import { randomUUID } from 'crypto';

export type PerformanceStatus = 'ON_TRACK' | 'WATCH' | 'AT_RISK' | 'FAILING';
export type WindowType = 'MTD' | 'LAST_30D' | 'LAST_60D' | 'LAST_90D' | 'CUSTOM';

export class PerformanceScorecardService {
    private static timezoneOffset = `AT TIME ZONE 'America/New_York'`;
    private static businessDate = `(NOW() AT TIME ZONE 'America/New_York')::date`;

    private static getScopeCte(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', params: any[]) {
        const userId = user.id;
        const orgId = user.organization_id;

        let whereClause = '';
        switch (scopeType) {
            case 'GLOBAL':
                if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('Forbidden');
                whereClause = '1=1';
                break;
            case 'ORG_DOWNLINE':
                params.push(orgId);
                whereClause = `u.id IN (SELECT user_id FROM organization_memberships WHERE organization_id = $${params.length})`;
                break;
            case 'MANAGER_DOWNLINE':
                params.push(userId);
                whereClause = `u.id IN (
                    WITH RECURSIVE downline AS (
                        SELECT id FROM users WHERE id = $${params.length}
                        UNION
                        SELECT u.id FROM users u INNER JOIN downline d ON u.manager_id = d.id
                    )
                    SELECT id FROM downline
                )`;
                break;
            case 'SELF_ONLY':
                params.push(userId);
                whereClause = `u.id = $${params.length}`;
                break;
        }

        return `
            WITH scoped_users AS (
                SELECT u.id as agent_id, u.manager_id, 
                       om.organization_id 
                FROM users u
                LEFT JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                WHERE ${whereClause}
            )
        `;
    }

    private static getWindowFilter(windowType: WindowType, params: any[], column: string, filters?: any) {
        let sql = '';
        if (windowType === 'MTD') {
            sql = ` AND (${column}::timestamp ${this.timezoneOffset})::date >= date_trunc('month', ${this.businessDate})::date`;
        } else if (windowType === 'LAST_30D') {
            sql = ` AND (${column}::timestamp ${this.timezoneOffset})::date >= ${this.businessDate} - INTERVAL '30 days'`;
        } else if (windowType === 'LAST_60D') {
            sql = ` AND (${column}::timestamp ${this.timezoneOffset})::date >= ${this.businessDate} - INTERVAL '60 days'`;
        } else if (windowType === 'LAST_90D') {
            sql = ` AND (${column}::timestamp ${this.timezoneOffset})::date >= ${this.businessDate} - INTERVAL '90 days'`;
        } else if (windowType === 'CUSTOM' && filters) {
            if (filters.issue_date_from) {
                params.push(filters.issue_date_from);
                sql += ` AND (${column}::timestamp ${this.timezoneOffset})::date >= $${params.length}::date`;
            }
            if (filters.issue_date_to) {
                params.push(filters.issue_date_to);
                sql += ` AND (${column}::timestamp ${this.timezoneOffset})::date <= $${params.length}::date`;
            }
        }
        return sql;
    }

    private static buildScorecardQuery(
        user: AppUser,
        windowType: WindowType,
        filters: any,
        scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY',
        groupBy: 'agent_id' | 'manager_id' | 'organization_id' | 'global'
    ) {
        const params: any[] = [];
        
        const dateFilterPolicy = this.getWindowFilter(windowType, params, 'p.effective_date', filters);
        const dateFilterSpend = this.getWindowFilter(windowType, params, 'sr.spend_date', filters);
        const dateFilterCase = this.getWindowFilter(windowType, params, 'a.created_at', filters);
        const dateFilterChargeback = this.getWindowFilter(windowType, params, 'ce.effective_at', filters);

        let selectGroup = '';
        let joinGroup = '';
        let groupByClause = '';
        
        if (groupBy === 'agent_id') {
            selectGroup = `su.agent_id as grouping_id, MAX(u.first_name || ' ' || u.last_name) as grouping_name, su.manager_id, su.organization_id`;
            joinGroup = `JOIN users u ON su.agent_id = u.id`;
            groupByClause = `GROUP BY su.agent_id, su.manager_id, su.organization_id`;
        } else if (groupBy === 'manager_id') {
            selectGroup = `su.manager_id as grouping_id, MAX(m.first_name || ' ' || m.last_name) as grouping_name, MAX(su.organization_id::text)::uuid as organization_id`;
            joinGroup = `LEFT JOIN users m ON su.manager_id = m.id`;
            groupByClause = `GROUP BY su.manager_id`;
        } else if (groupBy === 'organization_id') {
            selectGroup = `su.organization_id as grouping_id, MAX(o.name) as grouping_name`;
            joinGroup = `LEFT JOIN organizations o ON su.organization_id = o.id`;
            groupByClause = `GROUP BY su.organization_id`;
        } else {
            selectGroup = `'global' as grouping_id, 'Global' as grouping_name, MAX(su.organization_id::text)::uuid as organization_id`;
            groupByClause = ``;
        }

        const query = `
            ${this.getScopeCte(user, scopeType, params)},
            policy_metrics AS (
                SELECT 
                    p.agent_id,
                    COUNT(p.id) as issued_policies,
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE', 'LAPSED', 'CANCELLED') THEN 1 END) as placed_policies,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END) as active_in_force,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '30 days' THEN 1 END) as eligible_30,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '30 days' THEN 1 END) as retained_30,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '60 days' THEN 1 END) as eligible_60,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '60 days' THEN 1 END) as retained_60,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '90 days' THEN 1 END) as eligible_90,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '90 days' THEN 1 END) as retained_90,
                    
                    COUNT(CASE WHEN p.retention_status = 'LAPSED' THEN 1 END) as early_lapse_count,
                    COUNT(CASE WHEN p.reinstatement_date IS NOT NULL THEN 1 END) as reinstatement_count

                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                WHERE 1=1 ${dateFilterPolicy}
                GROUP BY p.agent_id
            ),
            commission_metrics AS (
                SELECT 
                    pc.agent_id,
                    SUM(COALESCE(pc.estimated_commission, 0)) as gross_commission,
                    SUM(CASE WHEN pc.commission_status = 'PAID' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission,
                    SUM(CASE WHEN pc.commission_status = 'PENDING' THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as pending_commission_amount
                FROM policy_commissions pc
                INNER JOIN policies p ON pc.policy_id = p.id
                INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                WHERE 1=1 ${dateFilterPolicy}
                GROUP BY pc.agent_id
            ),
            chargeback_metrics AS (
                SELECT
                    cc.agent_id,
                    COUNT(DISTINCT cc.id) as chargeback_case_count,
                    SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as total_reversal_amount,
                    SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as total_recovered_amount,
                    SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) - SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as outstanding_chargeback_amount
                FROM chargeback_cases cc
                LEFT JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                WHERE 1=1 ${dateFilterChargeback}
                GROUP BY cc.agent_id
            ),
            ad_spend_metrics AS (
                SELECT 
                    sa.agent_id,
                    SUM(COALESCE(sa.allocated_amount, 0)) as allocated_ad_spend
                FROM spend_allocations sa
                INNER JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                INNER JOIN scoped_users su ON sa.agent_id = su.agent_id
                WHERE 1=1 ${dateFilterSpend}
                GROUP BY sa.agent_id
            ),
            payout_exposure_metrics AS (
                SELECT 
                    pbi.payee_user_id as agent_id,
                    SUM(CASE WHEN pbi.status IN ('APPROVED', 'PARTIALLY_PAID') THEN COALESCE(pbi.approved_amount, 0) - COALESCE(pbi.paid_amount, 0) ELSE 0 END) as unpaid_payout_exposure
                FROM payout_batch_items pbi
                INNER JOIN scoped_users su ON pbi.payee_user_id = su.agent_id
                WHERE pbi.status NOT IN ('CANCELLED', 'DRAFT')
                GROUP BY pbi.payee_user_id
            ),
            case_metrics AS (
                SELECT 
                    a.agent_id,
                    COUNT(DISTINCT a.id) FILTER (WHERE a.carrier_status_normalized IN ('IN_UNDERWRITING', 'PENDING_REQUIREMENT')) as open_case_count,
                    COUNT(cr.id) FILTER (WHERE cr.status IN ('OPEN', 'RECEIVED')) as unresolved_requirements_count
                FROM applications a
                LEFT JOIN carrier_case_requirements cr ON a.id = cr.application_id
                INNER JOIN scoped_users su ON a.agent_id = su.agent_id
                WHERE 1=1 ${dateFilterCase}
                GROUP BY a.agent_id
            )
            SELECT 
                ${selectGroup},
                
                SUM(COALESCE(pm.issued_policies, 0))::int as issued_policies,
                SUM(COALESCE(pm.placed_policies, 0))::int as placed_policies,
                SUM(COALESCE(pm.active_in_force, 0))::int as active_in_force,
                
                SUM(COALESCE(pm.eligible_30, 0))::int as eligible_30,
                SUM(COALESCE(pm.retained_30, 0))::int as retained_30,
                CASE WHEN SUM(COALESCE(pm.eligible_30, 0)) > 0 THEN (SUM(COALESCE(pm.retained_30, 0))::numeric / SUM(COALESCE(pm.eligible_30, 0))::numeric) ELSE 0 END as persistency_30,
                
                SUM(COALESCE(pm.eligible_60, 0))::int as eligible_60,
                SUM(COALESCE(pm.retained_60, 0))::int as retained_60,
                CASE WHEN SUM(COALESCE(pm.eligible_60, 0)) > 0 THEN (SUM(COALESCE(pm.retained_60, 0))::numeric / SUM(COALESCE(pm.eligible_60, 0))::numeric) ELSE 0 END as persistency_60,

                SUM(COALESCE(pm.eligible_90, 0))::int as eligible_90,
                SUM(COALESCE(pm.retained_90, 0))::int as retained_90,
                CASE WHEN SUM(COALESCE(pm.eligible_90, 0)) > 0 THEN (SUM(COALESCE(pm.retained_90, 0))::numeric / SUM(COALESCE(pm.eligible_90, 0))::numeric) ELSE 0 END as persistency_90,

                SUM(COALESCE(pm.early_lapse_count, 0))::int as early_lapse_count,

                SUM(COALESCE(cm.gross_commission, 0))::numeric(12,2) as gross_commission,
                SUM(COALESCE(cm.paid_commission, 0))::numeric(12,2) as paid_commission,
                SUM(COALESCE(cm.pending_commission_amount, 0))::numeric(12,2) as pending_commission_amount,

                SUM(COALESCE(chm.chargeback_case_count, 0))::int as chargeback_case_count,
                SUM(COALESCE(chm.total_reversal_amount, 0))::numeric(12,2) as total_reversal_amount,
                SUM(COALESCE(chm.total_recovered_amount, 0))::numeric(12,2) as total_recovered_amount,
                SUM(COALESCE(chm.outstanding_chargeback_amount, 0))::numeric(12,2) as outstanding_chargeback_amount,

                CASE WHEN SUM(COALESCE(pm.placed_policies, 0)) > 0 
                     THEN (SUM(COALESCE(chm.chargeback_case_count, 0))::numeric / SUM(COALESCE(pm.placed_policies, 0))::numeric) 
                     ELSE 0 END as chargeback_case_rate,

                CASE WHEN SUM(COALESCE(cm.gross_commission, 0)) > 0 
                     THEN (SUM(COALESCE(chm.total_reversal_amount, 0))::numeric / SUM(COALESCE(cm.gross_commission, 0))::numeric) 
                     ELSE 0 END as chargeback_reversal_rate,

                SUM(COALESCE(pem.unpaid_payout_exposure, 0))::numeric(12,2) as unpaid_payout_exposure,
                SUM(COALESCE(am.allocated_ad_spend, 0))::numeric(12,2) as allocated_ad_spend,
                
                CASE WHEN SUM(COALESCE(pm.issued_policies, 0)) > 0 
                     THEN (SUM(COALESCE(am.allocated_ad_spend, 0)) / SUM(COALESCE(pm.issued_policies, 0)))::numeric(12,2) 
                     ELSE 0.00 END as cpa_issued,

                CASE WHEN SUM(COALESCE(pm.placed_policies, 0)) > 0 
                     THEN (SUM(COALESCE(am.allocated_ad_spend, 0)) / SUM(COALESCE(pm.placed_policies, 0)))::numeric(12,2) 
                     ELSE 0.00 END as cpa_placed,

                SUM(COALESCE(csm.open_case_count, 0))::int as open_case_count,
                SUM(COALESCE(csm.unresolved_requirements_count, 0))::int as unresolved_requirements_count

            FROM scoped_users su
            ${joinGroup}
            LEFT JOIN policy_metrics pm ON su.agent_id = pm.agent_id
            LEFT JOIN commission_metrics cm ON su.agent_id = cm.agent_id
            LEFT JOIN chargeback_metrics chm ON su.agent_id = chm.agent_id
            LEFT JOIN ad_spend_metrics am ON su.agent_id = am.agent_id
            LEFT JOIN payout_exposure_metrics pem ON su.agent_id = pem.agent_id
            LEFT JOIN case_metrics csm ON su.agent_id = csm.agent_id
            
            ${groupByClause}
            ORDER BY gross_commission DESC NULLS LAST
        `;

        return { query, params };
    }

    public static evaluateStandardSet(metrics: any, rules: any[]): { status: PerformanceStatus, evaluations: any[] } {
        let hasFail = false;
        let hasWarn = false;
        const evaluations = [];

        for (const rule of rules) {
            const val = Number(metrics[rule.metric_key] || 0);
            const threshold = Number(rule.threshold_value);
            let passed = true;

            if (rule.operator === 'GT') passed = val > threshold;
            else if (rule.operator === 'GTE') passed = val >= threshold;
            else if (rule.operator === 'LT') passed = val < threshold;
            else if (rule.operator === 'LTE') passed = val <= threshold;
            else if (rule.operator === 'EQ') passed = val === threshold;

            evaluations.push({
                rule_id: rule.id,
                metric_key: rule.metric_key,
                operator: rule.operator,
                threshold_value: rule.threshold_value,
                severity: rule.severity,
                actual_value: val,
                passed
            });

            if (!passed) {
                if (rule.severity === 'FAIL') hasFail = true;
                else if (rule.severity === 'WARN') hasWarn = true;
            }
        }

        let status: PerformanceStatus = 'ON_TRACK';
        if (hasFail) status = 'FAILING';
        else if (hasWarn) status = 'AT_RISK';
        else if (evaluations.some(e => !e.passed && e.severity === 'INFO')) status = 'WATCH';

        return { status, evaluations };
    }

    public static async getAllStandardSets() {
        const { rows } = await pool.query(`SELECT * FROM performance_standard_sets ORDER BY created_at DESC`);
        const { rows: rules } = await pool.query(`SELECT * FROM performance_standard_rules`);
        
        return rows.map(set => ({
            ...set,
            rules: rules.filter(r => r.standard_set_id === set.id)
        }));
    }

    public static resolveStandardSet(targetScope: 'GLOBAL' | 'ORG' | 'MANAGER' | 'AGENT', targetUserId: string | null, managerId: string | null, orgId: string | null, allSets: any[]) {
        if (targetScope === 'AGENT' && targetUserId) {
            const agentSet = allSets.find(s => s.scope_type === 'AGENT' && s.target_user_id === targetUserId);
            if (agentSet) return agentSet;
            if (managerId) {
                const managerSet = allSets.find(s => s.scope_type === 'MANAGER' && s.target_user_id === managerId);
                if (managerSet) return managerSet;
            }
        }

        if (targetScope === 'MANAGER' && targetUserId) {
            const managerSet = allSets.find(s => s.scope_type === 'MANAGER' && s.target_user_id === targetUserId);
            if (managerSet) return managerSet;
        }

        if (orgId) {
            const orgSet = allSets.find(s => s.scope_type === 'ORG' && s.organization_id === orgId && s.is_default === true);
            if (orgSet) return orgSet;
        }

        const globalSet = allSets.find(s => s.scope_type === 'GLOBAL' && s.is_default === true);
        return globalSet || null;
    }

    public static async getProducerScorecards(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', windowType: WindowType = 'MTD') {
        const { query, params } = this.buildScorecardQuery(user, windowType, filters, scopeType, 'agent_id');
        const { rows } = await pool.query(query, params);
        const allSets = await this.getAllStandardSets();
        
        return rows.map(row => {
            const standardSet = this.resolveStandardSet('AGENT', row.grouping_id, row.manager_id || null, row.organization_id, allSets);
            if (standardSet) {
                const { status, evaluations } = this.evaluateStandardSet(row, standardSet.rules);
                return { ...row, status, evaluations };
            }
            return { ...row, status: 'ON_TRACK', evaluations: [] };
        });
    }

    public static async getManagerScorecards(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', windowType: WindowType = 'MTD') {
        const { query, params } = this.buildScorecardQuery(user, windowType, filters, scopeType, 'manager_id');
        const { rows } = await pool.query(query, params);
        const allSets = await this.getAllStandardSets();
        
        return rows.map(row => {
            const standardSet = this.resolveStandardSet('MANAGER', row.grouping_id, null, row.organization_id, allSets);
            if (standardSet) {
                const { status, evaluations } = this.evaluateStandardSet(row, standardSet.rules);
                return { ...row, status, evaluations };
            }
            return { ...row, status: 'ON_TRACK', evaluations: [] };
        });
    }

    public static async getAgencyScorecards(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', windowType: WindowType = 'MTD') {
        const { query, params } = this.buildScorecardQuery(user, windowType, filters, scopeType, 'organization_id');
        const { rows } = await pool.query(query, params);
        const allSets = await this.getAllStandardSets();
        
        return rows.map(row => {
            const standardSet = this.resolveStandardSet('ORG', null, null, row.grouping_id, allSets);
            if (standardSet) {
                const { status, evaluations } = this.evaluateStandardSet(row, standardSet.rules);
                return { ...row, status, evaluations };
            }
            return { ...row, status: 'ON_TRACK', evaluations: [] };
        });
    }

    public static async getPerformanceOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', windowType: WindowType = 'MTD') {
        const { query, params } = this.buildScorecardQuery(user, windowType, filters, scopeType, 'global');
        const { rows } = await pool.query(query, params);
        const allSets = await this.getAllStandardSets();
        
        if (!rows.length) return null;
        const row = rows[0];
        
        let targetScope: 'GLOBAL'|'ORG'|'MANAGER'|'AGENT' = 'GLOBAL';
        if (scopeType === 'ORG_DOWNLINE') targetScope = 'ORG';
        else if (scopeType === 'MANAGER_DOWNLINE') targetScope = 'MANAGER';
        else if (scopeType === 'SELF_ONLY') targetScope = 'AGENT';
        
        const standardSet = this.resolveStandardSet(targetScope, user.id, (user as any).manager_id || null, user.organization_id || null, allSets);
        
        if (standardSet) {
            const { status, evaluations } = this.evaluateStandardSet(row, standardSet.rules);
            return { ...row, status, evaluations };
        }
        return { ...row, status: 'ON_TRACK', evaluations: [] };
    }

    public static async getProducerScorecardDetail(user: AppUser, producerId: string, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', windowType: WindowType = 'MTD') {
        const _filters = { ...filters };
        const scorecards = await this.getProducerScorecards(user, _filters, scopeType, windowType);
        return scorecards.find(s => s.grouping_id === producerId) || null;
    }

    public static async getUnderperformanceQueue(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', windowType: WindowType = 'MTD') {
        const producers = await this.getProducerScorecards(user, filters, scopeType, windowType);
        return producers.filter(p => p.status === 'FAILING' || p.status === 'AT_RISK');
    }

    public static async listPerformanceStandardSets(user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('Forbidden');
        const { rows } = await pool.query(`SELECT * FROM performance_standard_sets ORDER BY created_at DESC`);
        return rows;
    }

    public static async createPerformanceStandardSet(user: AppUser, payload: any) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('Forbidden');
        
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            if (payload.scope_type === 'MANAGER' || payload.scope_type === 'AGENT') {
                if (!payload.target_user_id) throw new Error(`target_user_id is required for scope ${payload.scope_type}`);
                const { rows } = await client.query('SELECT id FROM users WHERE id = $1', [payload.target_user_id]);
                if (!rows.length) throw new Error(`Target ${payload.scope_type.toLowerCase()} user not found`);
                
                if (payload.scope_type === 'MANAGER') {
                    const downlines = await client.query('SELECT 1 FROM users WHERE manager_id = $1 LIMIT 1', [payload.target_user_id]);
                    if (!downlines.rows.length) throw new Error(`Target user is not a manager (has no downlines)`);
                }
            }

            const setId = randomUUID();
            await client.query(`
                INSERT INTO performance_standard_sets (id, name, scope_type, organization_id, target_user_id, is_default, window_type, custom_start_date, custom_end_date, created_by_user_id)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            `, [setId, payload.name, payload.scope_type, payload.organization_id || null, payload.target_user_id || null, payload.is_default || false, payload.window_type, payload.custom_start_date || null, payload.custom_end_date || null, user.id]);

            if (payload.rules && payload.rules.length > 0) {
                for (const rule of payload.rules) {
                    await client.query(`
                        INSERT INTO performance_standard_rules (id, standard_set_id, metric_key, operator, threshold_value, severity)
                        VALUES ($1, $2, $3, $4, $5, $6)
                    `, [randomUUID(), setId, rule.metric_key, rule.operator, rule.threshold_value, rule.severity]);
                }
            }

            await client.query('COMMIT');

            await pool.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                VALUES ($1, 'PERFORMANCE_STANDARD_SET_CREATED', 'STANDARD_SET', $2, $3)
            `, [user.id, setId, JSON.stringify(payload)]);

            return { id: setId };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    public static async updatePerformanceStandardSet(user: AppUser, setId: string, payload: any) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('Forbidden');
        
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            if (payload.scope_type === 'MANAGER' || payload.scope_type === 'AGENT') {
                if (!payload.target_user_id) throw new Error(`target_user_id is required for scope ${payload.scope_type}`);
                const { rows } = await client.query('SELECT id FROM users WHERE id = $1', [payload.target_user_id]);
                if (!rows.length) throw new Error(`Target ${payload.scope_type.toLowerCase()} user not found`);
                
                if (payload.scope_type === 'MANAGER') {
                    const downlines = await client.query('SELECT 1 FROM users WHERE manager_id = $1 LIMIT 1', [payload.target_user_id]);
                    if (!downlines.rows.length) throw new Error(`Target user is not a manager (has no downlines)`);
                }
            }

            await client.query(`
                UPDATE performance_standard_sets 
                SET name = $1, scope_type = $2, organization_id = $3, target_user_id = $4, is_default = $5, window_type = $6, custom_start_date = $7, custom_end_date = $8
                WHERE id = $9
            `, [payload.name, payload.scope_type, payload.organization_id || null, payload.target_user_id || null, payload.is_default || false, payload.window_type, payload.custom_start_date || null, payload.custom_end_date || null, setId]);

            await client.query('DELETE FROM performance_standard_rules WHERE standard_set_id = $1', [setId]);

            if (payload.rules && payload.rules.length > 0) {
                for (const rule of payload.rules) {
                    await client.query(`
                        INSERT INTO performance_standard_rules (id, standard_set_id, metric_key, operator, threshold_value, severity)
                        VALUES ($1, $2, $3, $4, $5, $6)
                    `, [randomUUID(), setId, rule.metric_key, rule.operator, rule.threshold_value, rule.severity]);
                }
            }

            await client.query('COMMIT');

            await pool.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                VALUES ($1, 'PERFORMANCE_STANDARD_SET_UPDATED', 'STANDARD_SET', $2, $3)
            `, [user.id, setId, JSON.stringify(payload)]);

            return { id: setId };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }
}
