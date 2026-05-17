import { BookIntelligenceAlertsService } from './book-intelligence-alerts.service';
import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';

export class BookValueIntelligenceService {

    static async getSnapshotHealth(scopeType: string) {
        const query = `
            WITH last_run AS (
                SELECT status as last_run_status FROM book_snapshot_runs ORDER BY started_at DESC LIMIT 1
            ),
            latest_success AS (
                SELECT snapshot_date, completed_at, value_rows, cohort_rows, concentration_rows
                FROM book_snapshot_runs 
                WHERE status = 'SUCCESS' 
                ORDER BY completed_at DESC LIMIT 1
            )
            SELECT 
                ls.snapshot_date::text as latest_snapshot_date,
                ls.completed_at as latest_created_at,
                ls.value_rows,
                ls.cohort_rows,
                ls.concentration_rows,
                lr.last_run_status
            FROM latest_success ls
            LEFT JOIN last_run lr ON true
        `;
        const res = await pool.query(query);
        const health = res.rows[0] || { value_rows: 0, cohort_rows: 0, concentration_rows: 0, last_run_status: null };
        
        const missing_tables = [];
        if (parseInt(health.value_rows || '0') === 0) missing_tables.push('book_value_snapshots');
        if (parseInt(health.cohort_rows || '0') === 0) missing_tables.push('book_cohort_snapshots');
        
        if (scopeType === 'GLOBAL' || scopeType === 'ORG') {
            if (parseInt(health.concentration_rows || '0') === 0) missing_tables.push('book_concentration_snapshots');
        }

        let is_stale = false;
        let semanticState = 'Healthy';

        if (health.latest_created_at) {
            const hoursOld = (new Date().getTime() - new Date(health.latest_created_at).getTime()) / (1000 * 60 * 60);
            if (hoursOld > 48) {
                is_stale = true;
                semanticState = 'Warning';
            }
        } else {
            is_stale = true;
            semanticState = 'Warning';
        }

        if (health.last_run_status === 'RUNNING') {
            semanticState = 'Generating';
        } else if (missing_tables.length > 0 || health.last_run_status === 'FAILED') {
            semanticState = 'Error';
        }

        return {
            ...health,
            missing_tables,
            is_stale,
            semanticState
        };
    }

    public static async getSnapshotRunsHistory() {
        const query = `
            SELECT id, snapshot_date::text as snapshot_date, started_at, completed_at, duration_ms, 
                   triggered_by, triggered_by_user_id, status, value_rows, cohort_rows, concentration_rows,
                   error_code, error_message
            FROM book_snapshot_runs
            ORDER BY started_at DESC
            LIMIT 50
        `;
        const res = await pool.query(query);
        return res.rows;
    }


    // Constant CTE definition matching the exact membership requirements
    private static readonly SCOPING_CTES = `
        WITH RECURSIVE primary_memberships AS (
            SELECT DISTINCT ON (user_id) user_id, organization_id, reports_to_user_id
            FROM public.organization_memberships
            WHERE is_active = true
            ORDER BY user_id, is_primary DESC, created_at DESC
        ),
        manager_downline AS (
            SELECT DISTINCT
                om.organization_id,
                m.id AS root_manager_id,
                m.id AS agent_id,
                ARRAY[m.id] AS path
            FROM public.users m
            JOIN primary_memberships om
                ON om.user_id = m.id
            WHERE
                EXISTS (
                    SELECT 1
                    FROM public.users child
                    JOIN primary_memberships child_om
                        ON child_om.user_id = child.id
                       AND child_om.organization_id = om.organization_id
                    WHERE child_om.reports_to_user_id = m.id
                )
                OR m.role IN ('MANAGER', 'ADMIN', 'OPS')
            UNION ALL
            SELECT
                md.organization_id,
                md.root_manager_id,
                child.id AS agent_id,
                md.path || child.id
            FROM public.users child
            JOIN primary_memberships child_om
                ON child_om.user_id = child.id
            JOIN manager_downline md
                ON child_om.reports_to_user_id = md.agent_id
               AND child_om.organization_id = md.organization_id
            WHERE NOT child.id = ANY(md.path)
        ),
        scoped_users AS (
            SELECT 'GLOBAL' as scope_type, NULL::uuid as organization_id, NULL::uuid as target_user_id, u.id as agent_id FROM public.users u JOIN primary_memberships om ON u.id = om.user_id
            UNION ALL
            SELECT 'ORG' as scope_type, om.organization_id, NULL::uuid as target_user_id, u.id as agent_id FROM public.users u JOIN primary_memberships om ON u.id = om.user_id
            UNION ALL
            SELECT 'MANAGER' as scope_type, md.organization_id, md.root_manager_id as target_user_id, md.agent_id as agent_id FROM manager_downline md
            UNION ALL
            SELECT 'AGENT' as scope_type, om.organization_id, u.id as target_user_id, u.id as agent_id FROM public.users u JOIN primary_memberships om ON u.id = om.user_id
        )
    `;

    
    public static async generateBookSnapshotsWithAudit({
        snapshotDate,
        triggeredBy,
        triggeredByUserId,
    }: {
        snapshotDate?: string;
        triggeredBy: 'CRON' | 'MANUAL';
        triggeredByUserId?: string | null;
    }) {
        let runId = null;
        let effectiveDate = snapshotDate;
        if (!effectiveDate) {
            const dateRes = await pool.query(`SELECT TO_CHAR((NOW() AT TIME ZONE 'America/New_York')::date, 'YYYY-MM-DD') AS ny_date`);
            effectiveDate = dateRes.rows[0].ny_date;
        }

        let startTime = Date.now();
        try {
            const insertRes = await pool.query(`
                INSERT INTO book_snapshot_runs (snapshot_date, triggered_by, triggered_by_user_id, status)
                VALUES ($1, $2, $3, 'RUNNING')
                RETURNING id
            `, [effectiveDate, triggeredBy, triggeredByUserId || null]);
            runId = insertRes.rows[0].id;

            startTime = Date.now();
            await this.generateBookSnapshots(effectiveDate);
            const durationMs = Date.now() - startTime;

            const countRes = await pool.query(`
                SELECT 
                    (SELECT COUNT(*) FROM book_value_snapshots WHERE snapshot_date = $1) as v_rows,
                    (SELECT COUNT(*) FROM book_cohort_snapshots WHERE snapshot_date = $1) as c_rows,
                    (SELECT COUNT(*) FROM book_concentration_snapshots WHERE snapshot_date = $1) as r_rows
            `, [effectiveDate]);
            const counts = countRes.rows[0] || { v_rows: 0, c_rows: 0, r_rows: 0 };

            await pool.query(`
                UPDATE book_snapshot_runs 
                SET status = 'SUCCESS',
                    completed_at = NOW(),
                    duration_ms = $1,
                    value_rows = $2,
                    cohort_rows = $3,
                    concentration_rows = $4
                WHERE id = $5
            `, [durationMs, counts.v_rows, counts.c_rows, counts.r_rows, runId]);

            // Chain Phase 38 Alerts
            try {
                await BookIntelligenceAlertsService.generateAlertsForSnapshot(effectiveDate as string);
                await pool.query(`
                    UPDATE book_snapshot_runs 
                    SET metadata = metadata || jsonb_build_object('alert_status', 'SUCCESS')
                    WHERE id = $1
                `, [runId]);
            } catch (alertError: any) {
                console.error("Alert generation failed, but snapshot succeeded", alertError);
                await pool.query(`
                    UPDATE book_snapshot_runs 
                    SET metadata = metadata || jsonb_build_object(
                        'alert_status', 'FAILED',
                        'alert_error', $1::text,
                        'alert_failed_at', NOW()
                    )
                    WHERE id = $2
                `, [alertError.message || String(alertError), runId]);
            }

        } catch (e: any) {
            if (runId) {
                const failDurationMs = Date.now() - startTime;
                if (e.message?.includes('CONCURRENCY_LOCKED')) {
                    await pool.query(`
                        UPDATE book_snapshot_runs 
                        SET status = 'SKIPPED',
                            completed_at = NOW(),
                            duration_ms = $1,
                            error_code = 'CONCURRENCY_LOCKED'
                        WHERE id = $2
                    `, [failDurationMs, runId]);
                } else {
                    await pool.query(`
                        UPDATE book_snapshot_runs 
                        SET status = 'FAILED',
                            completed_at = NOW(),
                            duration_ms = $1,
                            error_code = 'GENERATION_ERROR',
                            error_message = $2
                        WHERE id = $3
                    `, [failDurationMs, e.message, runId]);
                }
                
                // Chain Phase 38 System Health Alerts on Failure
                try {
                    await BookIntelligenceAlertsService.generateSystemHealthAlerts(effectiveDate as string);
                } catch (healthError) {
                    console.error("System health alert generation failed after snapshot failure", healthError);
                }
            }
            throw e;
        }
    }

    public static async generateBookSnapshots(snapshotDate?: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // 1. Transaction Concurrency Protection
            const lockRes = await client.query(`SELECT pg_try_advisory_xact_lock(hashtext('book_value_intelligence_generate')) AS locked`);
            if (!lockRes.rows[0].locked) {
                throw new Error('CONCURRENCY_LOCKED: Snapshot generation is already in progress');
            }
            
            // 2. Single Canonical Date evaluation
            const dateRes = await client.query(`SELECT TO_CHAR((NOW() AT TIME ZONE 'America/New_York')::date, 'YYYY-MM-DD') AS ny_date`);
            const effectiveDate = snapshotDate || dateRes.rows[0].ny_date;
            const params = [effectiveDate];

            // Clear idempotency
            await client.query(`DELETE FROM book_value_snapshots WHERE snapshot_date = $1`, params);
            await client.query(`DELETE FROM book_cohort_snapshots WHERE snapshot_date = $1`, params);
            await client.query(`DELETE FROM book_concentration_snapshots WHERE snapshot_date = $1`, params);
            
            // Insert Value Snapshots
            const insertMetricsQuery = `
                ${this.SCOPING_CTES},
                policy_metrics AS (
                    SELECT 
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        p.carrier_id,
                        COUNT(CASE WHEN COALESCE(p.issue_date, p.created_at::date) <= $1::date THEN p.id END) as issued_policies,
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE', 'LAPSED', 'CANCELLED') AND p.effective_date <= $1::date THEN 1 END) as placed_policies,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date THEN 1 END) as active_in_force,
                        COUNT(CASE WHEN p.retention_status = 'LAPSED' AND p.effective_date <= $1::date THEN 1 END) as lapsed_policies,
                        COUNT(CASE WHEN p.retention_status = 'CANCELLED' AND p.effective_date <= $1::date THEN 1 END) as cancelled_policies,
                        SUM(CASE WHEN p.effective_date <= $1::date THEN COALESCE(p.annual_premium, 0) ELSE 0 END) as annual_premium_total,
                        0 as face_amount_total,
                        
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1::date - INTERVAL '30 days' THEN 1 END) as eligible_30,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date - INTERVAL '30 days' THEN 1 END) as retained_30,
                        
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1::date - INTERVAL '60 days' THEN 1 END) as eligible_60,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date - INTERVAL '60 days' THEN 1 END) as retained_60,
                        
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1::date - INTERVAL '90 days' THEN 1 END) as eligible_90,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date - INTERVAL '90 days' THEN 1 END) as retained_90,
                        
                        COUNT(DISTINCT CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date THEN su.agent_id END) as active_producer_count
                    FROM scoped_users su
                    INNER JOIN policies p ON su.agent_id = p.agent_id
                    WHERE COALESCE(p.issue_date, p.effective_date, p.created_at::date) <= $1::date
                    GROUP BY GROUPING SETS (
                        (su.scope_type, su.organization_id, su.target_user_id),
                        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)
                    )
                ),
                commission_metrics AS (
                    SELECT 
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        p.carrier_id,
                        SUM(CASE WHEN pc.created_at::date <= $1::date THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as gross_commission,
                        SUM(CASE WHEN pc.commission_status = 'PAID' AND COALESCE(pc.payment_confirmed_at::date, pc.created_at::date) <= $1::date THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission
                    FROM policy_commissions pc
                    INNER JOIN policies p ON pc.policy_id = p.id
                    INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                    WHERE COALESCE(p.issue_date, p.effective_date, p.created_at::date) <= $1::date
                    GROUP BY GROUPING SETS (
                        (su.scope_type, su.organization_id, su.target_user_id),
                        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)
                    )
                ),
                chargeback_metrics AS (
                    SELECT
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        p.carrier_id,
                        COUNT(DISTINCT cc.id) as chargeback_case_count,
                        SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as total_reversal_amount,
                        SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as total_recovered_amount,
                        SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) - SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as outstanding_chargeback_amount
                    FROM chargeback_cases cc
                    INNER JOIN policies p ON cc.policy_id = p.id
                    LEFT JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id AND COALESCE(ce.effective_at, ce.created_at)::date <= $1::date
                    INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                    WHERE cc.opened_at::date <= $1::date
                    AND COALESCE(p.issue_date, p.effective_date, p.created_at::date) <= $1::date
                    GROUP BY GROUPING SETS (
                        (su.scope_type, su.organization_id, su.target_user_id),
                        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id)
                    )
                ),
                spend_metrics AS (
                    SELECT 
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        NULL::uuid as carrier_id,
                        SUM(COALESCE(pma.allocated_amount, 0)) as allocated_ad_spend
                    FROM spend_allocations pma
                    INNER JOIN scoped_users su ON pma.agent_id = su.agent_id
                    WHERE pma.allocated_at::date <= $1::date
                    GROUP BY su.scope_type, su.organization_id, su.target_user_id
                )
                INSERT INTO book_value_snapshots (
                    snapshot_date, scope_type, organization_id, target_user_id, carrier_id,
                    issued_policies, placed_policies, active_in_force, lapsed_policies, cancelled_policies,
                    annual_premium_total, face_amount_total,
                    gross_commission, paid_commission, total_reversal_amount, total_recovered_amount, outstanding_chargeback_amount,
                    net_after_chargebacks, allocated_ad_spend, net_after_chargebacks_and_spend,
                    persistency_30, persistency_60, persistency_90,
                    chargeback_case_count, chargeback_case_rate, chargeback_reversal_rate,
                    active_producer_count
                )
                SELECT 
                    $1, pm.scope_type, pm.organization_id, pm.target_user_id, pm.carrier_id,
                    pm.issued_policies, pm.placed_policies, pm.active_in_force, pm.lapsed_policies, pm.cancelled_policies,
                    pm.annual_premium_total, pm.face_amount_total,
                    COALESCE(cm.gross_commission, 0),
                    COALESCE(cm.paid_commission, 0),
                    COALESCE(cbm.total_reversal_amount, 0),
                    COALESCE(cbm.total_recovered_amount, 0),
                    COALESCE(cbm.outstanding_chargeback_amount, 0),
                    COALESCE(cm.gross_commission, 0) - COALESCE(cbm.total_reversal_amount, 0),
                    COALESCE(sm.allocated_ad_spend, 0),
                    COALESCE(cm.gross_commission, 0) - COALESCE(cbm.total_reversal_amount, 0) - COALESCE(sm.allocated_ad_spend, 0),
                    CASE WHEN pm.eligible_30 > 0 THEN CAST(pm.retained_30 AS NUMERIC) / pm.eligible_30 ELSE 0 END,
                    CASE WHEN pm.eligible_60 > 0 THEN CAST(pm.retained_60 AS NUMERIC) / pm.eligible_60 ELSE 0 END,
                    CASE WHEN pm.eligible_90 > 0 THEN CAST(pm.retained_90 AS NUMERIC) / pm.eligible_90 ELSE 0 END,
                    COALESCE(cbm.chargeback_case_count, 0),
                    CASE WHEN pm.placed_policies > 0 THEN CAST(COALESCE(cbm.chargeback_case_count, 0) AS NUMERIC) / pm.placed_policies ELSE 0 END,
                    CASE WHEN COALESCE(cm.gross_commission, 0) > 0 THEN CAST(COALESCE(cbm.total_reversal_amount, 0) AS NUMERIC) / COALESCE(cm.gross_commission, 0) ELSE 0 END,
                    pm.active_producer_count
                FROM policy_metrics pm
                LEFT JOIN commission_metrics cm ON 
                    pm.scope_type = cm.scope_type AND 
                    pm.organization_id IS NOT DISTINCT FROM cm.organization_id AND 
                    pm.target_user_id IS NOT DISTINCT FROM cm.target_user_id AND
                    pm.carrier_id IS NOT DISTINCT FROM cm.carrier_id
                LEFT JOIN chargeback_metrics cbm ON 
                    pm.scope_type = cbm.scope_type AND 
                    pm.organization_id IS NOT DISTINCT FROM cbm.organization_id AND 
                    pm.target_user_id IS NOT DISTINCT FROM cbm.target_user_id AND
                    pm.carrier_id IS NOT DISTINCT FROM cbm.carrier_id
                LEFT JOIN spend_metrics sm ON 
                    pm.scope_type = sm.scope_type AND 
                    pm.organization_id IS NOT DISTINCT FROM sm.organization_id AND 
                    pm.target_user_id IS NOT DISTINCT FROM sm.target_user_id AND
                    pm.carrier_id IS NULL AND sm.carrier_id IS NULL
            `;
            await client.query(insertMetricsQuery, params);

            // Insert Cohort Snapshots
            const insertCohortsQuery = `
                ${this.SCOPING_CTES},
                policy_cohort_metrics AS (
                    SELECT 
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        p.carrier_id,
                        DATE_TRUNC('month', p.effective_date)::date as cohort_month,
                        COUNT(CASE WHEN COALESCE(p.issue_date, p.created_at::date) <= $1::date THEN p.id END) as issued_policies,
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE', 'LAPSED', 'CANCELLED') AND p.effective_date <= $1::date THEN 1 END) as placed_policies,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date THEN 1 END) as active_in_force,
                        COUNT(CASE WHEN p.retention_status = 'LAPSED' AND p.effective_date <= $1::date THEN 1 END) as lapsed_policies,
                        COUNT(CASE WHEN p.retention_status = 'CANCELLED' AND p.effective_date <= $1::date THEN 1 END) as cancelled_policies,
                        SUM(CASE WHEN p.effective_date <= $1::date THEN COALESCE(p.annual_premium, 0) ELSE 0 END) as annual_premium_total,
                        
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1::date - INTERVAL '30 days' THEN 1 END) as eligible_30,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date - INTERVAL '30 days' THEN 1 END) as retained_30,
                        
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1::date - INTERVAL '60 days' THEN 1 END) as eligible_60,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date - INTERVAL '60 days' THEN 1 END) as retained_60,
                        
                        COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= $1::date - INTERVAL '90 days' THEN 1 END) as eligible_90,
                        COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= $1::date - INTERVAL '90 days' THEN 1 END) as retained_90
                    FROM scoped_users su
                    INNER JOIN policies p ON su.agent_id = p.agent_id
                    WHERE p.effective_date IS NOT NULL AND p.effective_date <= $1::date
                    AND COALESCE(p.issue_date, p.effective_date, p.created_at::date) <= $1::date
                    GROUP BY GROUPING SETS (
                        (su.scope_type, su.organization_id, su.target_user_id, DATE_TRUNC('month', p.effective_date)::date),
                        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id, DATE_TRUNC('month', p.effective_date)::date)
                    )
                ),
                commission_cohort_metrics AS (
                    SELECT 
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        p.carrier_id,
                        DATE_TRUNC('month', p.effective_date)::date as cohort_month,
                        SUM(CASE WHEN pc.created_at::date <= $1::date THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as gross_commission
                    FROM policy_commissions pc
                    INNER JOIN policies p ON pc.policy_id = p.id
                    INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                    WHERE p.effective_date IS NOT NULL AND p.effective_date <= $1::date
                    AND COALESCE(p.issue_date, p.effective_date, p.created_at::date) <= $1::date
                    GROUP BY GROUPING SETS (
                        (su.scope_type, su.organization_id, su.target_user_id, DATE_TRUNC('month', p.effective_date)::date),
                        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id, DATE_TRUNC('month', p.effective_date)::date)
                    )
                ),
                chargeback_cohort_metrics AS (
                    SELECT
                        su.scope_type,
                        su.organization_id,
                        su.target_user_id,
                        p.carrier_id,
                        DATE_TRUNC('month', p.effective_date)::date as cohort_month,
                        SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as total_reversal_amount,
                        SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as total_recovered_amount
                    FROM chargeback_cases cc
                    INNER JOIN policies p ON cc.policy_id = p.id
                    LEFT JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id AND COALESCE(ce.effective_at, ce.created_at)::date <= $1::date
                    INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                    WHERE p.effective_date IS NOT NULL AND p.effective_date <= $1::date AND cc.opened_at::date <= $1::date
                    AND COALESCE(p.issue_date, p.effective_date, p.created_at::date) <= $1::date
                    GROUP BY GROUPING SETS (
                        (su.scope_type, su.organization_id, su.target_user_id, DATE_TRUNC('month', p.effective_date)::date),
                        (su.scope_type, su.organization_id, su.target_user_id, p.carrier_id, DATE_TRUNC('month', p.effective_date)::date)
                    )
                )
                INSERT INTO book_cohort_snapshots (
                    snapshot_date, cohort_month, scope_type, organization_id, target_user_id, carrier_id,
                    issued_policies, placed_policies, active_in_force, lapsed_policies, cancelled_policies,
                    annual_premium_total, gross_commission, total_reversal_amount, total_recovered_amount, net_after_chargebacks,
                    allocated_ad_spend, net_after_chargebacks_and_spend,
                    persistency_30, persistency_60, persistency_90
                )
                SELECT 
                    $1, pm.cohort_month, pm.scope_type, pm.organization_id, pm.target_user_id, pm.carrier_id,
                    pm.issued_policies, pm.placed_policies, pm.active_in_force, pm.lapsed_policies, pm.cancelled_policies,
                    pm.annual_premium_total,
                    COALESCE(cm.gross_commission, 0),
                    COALESCE(cbm.total_reversal_amount, 0),
                    COALESCE(cbm.total_recovered_amount, 0),
                    COALESCE(cm.gross_commission, 0) - COALESCE(cbm.total_reversal_amount, 0),
                    0 as allocated_ad_spend, -- Spend is not cohortable by policy effective date easily
                    COALESCE(cm.gross_commission, 0) - COALESCE(cbm.total_reversal_amount, 0),
                    CASE WHEN pm.eligible_30 > 0 THEN CAST(pm.retained_30 AS NUMERIC) / pm.eligible_30 ELSE 0 END,
                    CASE WHEN pm.eligible_60 > 0 THEN CAST(pm.retained_60 AS NUMERIC) / pm.eligible_60 ELSE 0 END,
                    CASE WHEN pm.eligible_90 > 0 THEN CAST(pm.retained_90 AS NUMERIC) / pm.eligible_90 ELSE 0 END
                FROM policy_cohort_metrics pm
                LEFT JOIN commission_cohort_metrics cm ON 
                    pm.scope_type = cm.scope_type AND pm.organization_id IS NOT DISTINCT FROM cm.organization_id AND 
                    pm.target_user_id IS NOT DISTINCT FROM cm.target_user_id AND pm.carrier_id IS NOT DISTINCT FROM cm.carrier_id AND pm.cohort_month = cm.cohort_month
                LEFT JOIN chargeback_cohort_metrics cbm ON 
                    pm.scope_type = cbm.scope_type AND pm.organization_id IS NOT DISTINCT FROM cbm.organization_id AND 
                    pm.target_user_id IS NOT DISTINCT FROM cbm.target_user_id AND pm.carrier_id IS NOT DISTINCT FROM cbm.carrier_id AND pm.cohort_month = cbm.cohort_month
            `;
            await client.query(insertCohortsQuery, params);

            // 3. Generate Concentration Snapshots
            const scopes = ['GLOBAL', 'ORG'];
            
            for (const sc of scopes) {
                const orgGroup = sc === 'GLOBAL' ? 'NULL::uuid' : 'organization_id';
                const orgGroupTable = sc === 'GLOBAL' ? 'NULL::uuid' : 'b.organization_id';
                const pConc = [effectiveDate, sc];
                
                await client.query(`
                    INSERT INTO book_concentration_snapshots (
                        snapshot_date, scope_type, organization_id,
                        top_1_carrier_share, top_3_carrier_share,
                        top_1_agency_share, top_5_agency_share,
                        top_1_manager_share, top_5_manager_share,
                        top_1_producer_share, top_10_producer_share,
                        book_top_1_carrier_share, book_top_3_carrier_share,
                        book_top_1_agency_share, book_top_5_agency_share,
                        book_top_1_manager_share, book_top_5_manager_share,
                        book_top_1_producer_share, book_top_10_producer_share
                    )
                    WITH totals AS (
                        SELECT 
                            ${orgGroup} as org_id,
                            SUM(net_after_chargebacks_and_spend) as total_net_agency,
                            SUM(net_after_chargebacks) as total_net_carrier,
                            SUM(active_in_force) as total_aif
                        FROM book_value_snapshots 
                        WHERE snapshot_date = $1 AND scope_type = $2 AND target_user_id IS NULL AND carrier_id IS NULL
                        GROUP BY ${orgGroup}
                    ),
                    carrier_ranks AS (
                        SELECT ${orgGroup} as org_id, 
                               SUM(net_after_chargebacks) as net, SUM(active_in_force) as aif,
                               ROW_NUMBER() OVER(PARTITION BY ${orgGroup} ORDER BY SUM(net_after_chargebacks) DESC) as rn_net,
                               ROW_NUMBER() OVER(PARTITION BY ${orgGroup} ORDER BY SUM(active_in_force) DESC) as rn_aif
                        FROM book_value_snapshots
                        WHERE snapshot_date = $1 AND scope_type = $2 AND target_user_id IS NULL AND carrier_id IS NOT NULL
                        GROUP BY ${orgGroup}, carrier_id
                    ),
                    agency_ranks AS (
                        SELECT NULL::uuid as org_id,
                               SUM(net_after_chargebacks_and_spend) as net, SUM(active_in_force) as aif,
                               ROW_NUMBER() OVER(ORDER BY SUM(net_after_chargebacks_and_spend) DESC) as rn_net,
                               ROW_NUMBER() OVER(ORDER BY SUM(active_in_force) DESC) as rn_aif
                        FROM book_value_snapshots
                        WHERE snapshot_date = $1 AND scope_type = 'ORG' AND target_user_id IS NULL AND carrier_id IS NULL AND $2 = 'GLOBAL'
                        GROUP BY organization_id
                    ),
                    manager_ranks AS (
                        SELECT ${orgGroupTable} as org_id, 
                               SUM(b.net_after_chargebacks_and_spend) as net, SUM(b.active_in_force) as aif,
                               ROW_NUMBER() OVER(PARTITION BY ${orgGroupTable} ORDER BY SUM(b.net_after_chargebacks_and_spend) DESC) as rn_net,
                               ROW_NUMBER() OVER(PARTITION BY ${orgGroupTable} ORDER BY SUM(b.active_in_force) DESC) as rn_aif
                        FROM book_value_snapshots b
                        JOIN users u ON b.target_user_id = u.id
                        JOIN organization_memberships om ON u.id = om.user_id AND b.organization_id = om.organization_id
                        WHERE b.snapshot_date = $1 AND b.scope_type = 'AGENT' AND b.carrier_id IS NULL AND om.reports_to_user_id IS NOT NULL AND om.is_active = true
                        GROUP BY ${orgGroupTable}, om.reports_to_user_id
                    ),
                    producer_ranks AS (
                        SELECT ${orgGroup} as org_id, 
                               SUM(net_after_chargebacks_and_spend) as net, SUM(active_in_force) as aif,
                               ROW_NUMBER() OVER(PARTITION BY ${orgGroup} ORDER BY SUM(net_after_chargebacks_and_spend) DESC) as rn_net,
                               ROW_NUMBER() OVER(PARTITION BY ${orgGroup} ORDER BY SUM(active_in_force) DESC) as rn_aif
                        FROM book_value_snapshots
                        WHERE snapshot_date = $1 AND scope_type = 'AGENT' AND carrier_id IS NULL
                        GROUP BY ${orgGroup}, target_user_id
                    )
                    SELECT 
                        $1, $2, t.org_id,
                        
                        COALESCE((SELECT SUM(net) FROM carrier_ranks cr WHERE cr.org_id IS NOT DISTINCT FROM t.org_id AND cr.rn_net <= 1) / NULLIF(t.total_net_carrier, 0), 0),
                        COALESCE((SELECT SUM(net) FROM carrier_ranks cr WHERE cr.org_id IS NOT DISTINCT FROM t.org_id AND cr.rn_net <= 3) / NULLIF(t.total_net_carrier, 0), 0),
                        COALESCE((SELECT SUM(net) FROM agency_ranks ar WHERE ar.org_id IS NOT DISTINCT FROM t.org_id AND ar.rn_net <= 1) / NULLIF(t.total_net_agency, 0), 0),
                        COALESCE((SELECT SUM(net) FROM agency_ranks ar WHERE ar.org_id IS NOT DISTINCT FROM t.org_id AND ar.rn_net <= 5) / NULLIF(t.total_net_agency, 0), 0),
                        COALESCE((SELECT SUM(net) FROM manager_ranks mr WHERE mr.org_id IS NOT DISTINCT FROM t.org_id AND mr.rn_net <= 1) / NULLIF(t.total_net_agency, 0), 0),
                        COALESCE((SELECT SUM(net) FROM manager_ranks mr WHERE mr.org_id IS NOT DISTINCT FROM t.org_id AND mr.rn_net <= 5) / NULLIF(t.total_net_agency, 0), 0),
                        COALESCE((SELECT SUM(net) FROM producer_ranks pr WHERE pr.org_id IS NOT DISTINCT FROM t.org_id AND pr.rn_net <= 1) / NULLIF(t.total_net_agency, 0), 0),
                        COALESCE((SELECT SUM(net) FROM producer_ranks pr WHERE pr.org_id IS NOT DISTINCT FROM t.org_id AND pr.rn_net <= 10) / NULLIF(t.total_net_agency, 0), 0),
                        
                        COALESCE((SELECT SUM(aif) FROM carrier_ranks cr WHERE cr.org_id IS NOT DISTINCT FROM t.org_id AND cr.rn_aif <= 1) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM carrier_ranks cr WHERE cr.org_id IS NOT DISTINCT FROM t.org_id AND cr.rn_aif <= 3) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM agency_ranks ar WHERE ar.org_id IS NOT DISTINCT FROM t.org_id AND ar.rn_aif <= 1) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM agency_ranks ar WHERE ar.org_id IS NOT DISTINCT FROM t.org_id AND ar.rn_aif <= 5) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM manager_ranks mr WHERE mr.org_id IS NOT DISTINCT FROM t.org_id AND mr.rn_aif <= 1) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM manager_ranks mr WHERE mr.org_id IS NOT DISTINCT FROM t.org_id AND mr.rn_aif <= 5) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM producer_ranks pr WHERE pr.org_id IS NOT DISTINCT FROM t.org_id AND pr.rn_aif <= 1) / NULLIF(t.total_aif, 0), 0),
                        COALESCE((SELECT SUM(aif) FROM producer_ranks pr WHERE pr.org_id IS NOT DISTINCT FROM t.org_id AND pr.rn_aif <= 10) / NULLIF(t.total_aif, 0), 0)
                    FROM totals t;
                `, pConc);
            }

            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    private static getScopeArgs(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        let dbScope = 'GLOBAL';
        let orgId = null;
        let targetId = null;

        if (scopeType === 'ORG_DOWNLINE') {
            dbScope = 'ORG';
            orgId = user.organization_id;
        } else if (scopeType === 'MANAGER_DOWNLINE') {
            dbScope = 'MANAGER';
            orgId = user.organization_id;
            targetId = user.id;
        } else if (scopeType === 'SELF_ONLY') {
            dbScope = 'AGENT';
            orgId = user.organization_id;
            targetId = user.id;
        }
        return { dbScope, orgId, targetId };
    }

    public static async getBookOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { dbScope, orgId, targetId } = this.getScopeArgs(user, scopeType);
        const params: any[] = [dbScope];
        let conditions = [];
        if (orgId) { params.push(orgId); conditions.push(`organization_id = $${params.length}`); } else { conditions.push(`organization_id IS NULL`); }
        if (targetId) { params.push(targetId); conditions.push(`target_user_id = $${params.length}`); } else { conditions.push(`target_user_id IS NULL`); }
        
        let dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        
        const { rows } = await pool.query(`
            SELECT * FROM book_value_snapshots
            WHERE scope_type = $1 AND carrier_id IS NULL
            AND ${conditions.join(' AND ')}
            ${dateFilter}
        `, params);
        
        return rows.length ? rows[0] : null;
    }

    public static async getCarrierBookQuality(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { dbScope, orgId, targetId } = this.getScopeArgs(user, scopeType);
        const params: any[] = [dbScope];
        let conditions = [];
        if (orgId) { params.push(orgId); conditions.push(`organization_id = $${params.length}`); } else { conditions.push(`organization_id IS NULL`); }
        if (targetId) { params.push(targetId); conditions.push(`target_user_id = $${params.length}`); } else { conditions.push(`target_user_id IS NULL`); }
        
        let dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        
        const { rows } = await pool.query(`
            SELECT b.*, c.name as carrier_name
            FROM book_value_snapshots b
            JOIN carriers c ON b.carrier_id = c.id
            WHERE scope_type = $1 AND carrier_id IS NOT NULL
            AND ${conditions.join(' AND ')}
            ${dateFilter}
            ORDER BY b.net_after_chargebacks DESC
        `, params);
        
        return rows;
    }

    public static async getBookConcentrationRisk(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE') {
        const dbScope = scopeType === 'GLOBAL' ? 'GLOBAL' : 'ORG';
        const orgId = scopeType === 'ORG_DOWNLINE' ? user.organization_id : null;
        
        const params: any[] = [dbScope];
        let conditions = [];
        if (orgId) { params.push(orgId); conditions.push(`organization_id = $${params.length}`); } else { conditions.push(`organization_id IS NULL`); }

        let dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_concentration_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_concentration_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        
        const { rows } = await pool.query(`
            SELECT * FROM book_concentration_snapshots
            WHERE scope_type = $1 
            AND ${conditions.join(' AND ')}
            ${dateFilter}
        `, params);
        
        return rows.length ? rows[0] : null;
    }
    
    public static async getCohortSurvivorship(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { dbScope, orgId, targetId } = this.getScopeArgs(user, scopeType);
        const params: any[] = [dbScope];
        let conditions = [];
        if (orgId) { params.push(orgId); conditions.push(`organization_id = $${params.length}`); } else { conditions.push(`organization_id IS NULL`); }
        if (targetId) { params.push(targetId); conditions.push(`target_user_id = $${params.length}`); } else { conditions.push(`target_user_id IS NULL`); }
        
        let dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_cohort_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_cohort_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        
        const { rows } = await pool.query(`
            SELECT * FROM book_cohort_snapshots
            WHERE scope_type = $1 AND carrier_id IS NULL
            AND ${conditions.join(' AND ')}
            ${dateFilter}
            ORDER BY cohort_month DESC
            LIMIT 12
        `, params);
        
        return rows;
    }

    public static async getAgencyBookQuality(user: AppUser, filters: any, scopeType: 'GLOBAL') {
        if (scopeType !== 'GLOBAL') return [];
        const params: any[] = ['ORG'];
        let dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        const { rows } = await pool.query(`
            SELECT b.*, o.name as organization_name
            FROM book_value_snapshots b
            JOIN organizations o ON b.organization_id = o.id
            WHERE scope_type = $1 AND carrier_id IS NULL AND target_user_id IS NULL
            ${dateFilter}
            ORDER BY b.net_after_chargebacks_and_spend DESC
        `, params);
        return rows;
    }
    
    public static async getManagerBookQuality(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE') {
        const orgId = scopeType === 'ORG_DOWNLINE' ? user.organization_id : null;
        const params: any[] = ['MANAGER'];
        let conditions = [];
        if (orgId) { params.push(orgId); conditions.push(`b.organization_id = $${params.length}`); }
        let dateFilter = `AND b.snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND b.snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        const { rows } = await pool.query(`
            SELECT b.*, u.first_name, u.last_name
            FROM book_value_snapshots b
            JOIN users u ON b.target_user_id = u.id
            WHERE b.scope_type = $1 AND b.carrier_id IS NULL
            ${conditions.length > 0 ? 'AND ' + conditions.join(' AND ') : ''}
            ${dateFilter}
            ORDER BY b.net_after_chargebacks_and_spend DESC
            LIMIT 100
        `, params);
        return rows;
    }

    public static async getProducerBookQuality(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const params: any[] = ['AGENT'];
        let conditions = [];
        if (scopeType === 'ORG_DOWNLINE') {
            params.push(user.organization_id);
            conditions.push(`b.organization_id = $${params.length}`);
        } else if (scopeType === 'MANAGER_DOWNLINE') {
            params.push(user.id); // $2
            params.push(user.organization_id); // $3
            conditions.push(`b.organization_id = $3`);
            conditions.push(`b.target_user_id IN (SELECT agent_id FROM manager_downline WHERE root_manager_id = $2 AND organization_id = $3)`);
        }

        let dateFilter = `AND b.snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1)`;
        if (filters?.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter = `AND b.snapshot_date = (SELECT MAX(snapshot_date) FROM book_value_snapshots WHERE scope_type = $1 AND snapshot_date <= $${params.length})`;
        }
        
        const withCte = scopeType === 'MANAGER_DOWNLINE' ? this.SCOPING_CTES : '';

        const { rows } = await pool.query(`
            ${withCte}
            SELECT b.*, u.first_name, u.last_name
            FROM book_value_snapshots b
            JOIN users u ON b.target_user_id = u.id
            WHERE b.scope_type = $1 AND b.carrier_id IS NULL
            ${conditions.length > 0 ? 'AND ' + conditions.join(' AND ') : ''}
            ${dateFilter}
            ORDER BY b.net_after_chargebacks_and_spend DESC
            LIMIT 100
        `, params);
        return rows;
    }
}
