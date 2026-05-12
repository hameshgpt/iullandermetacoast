import { pool } from '../db/pool';

export interface AnalyticsFilters {
    organization_id?: string;
    agent_id?: string;
    date_from?: string;
    date_to?: string;
    carrier_status_normalized?: string;
    needs_agent_action?: boolean | string;
    needs_ops_action?: boolean | string;
    stale_only?: boolean | string;
    open_requirements_only?: boolean | string;
    payout_status?: string;
}

export class ManagementAnalyticsService {
    
    /**
     * RBAC Rules:
     * - ADMIN / OPS: Global (1=1)
     * - ORG_OWNER / ORG_ADMIN: Same org
     * - ORG_MANAGER: Downline/authorized only (using user_owns_entity)
     * - ORG_AGENT: BLOCKED (handled at route level)
     */
    private static getRbacCondition(user: any, tableAlias: string = 'a'): string {
        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        if (isGlobalAdmin) return `1=1`;

        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');
        if (isOrgAdmin) {
            return `${tableAlias}.organization_id = '${user.organization_id}'`;
        }

        // Manager downline visibility
        return `public.user_owns_entity('APPLICATION', ${tableAlias}.id, '${user.id}')`;
    }

    private static applyFilters(user: any, filters: AnalyticsFilters, tableAlias: string = 'a'): { condition: string, params: any[], paramIndex: number } {
        const rbacCondition = this.getRbacCondition(user, tableAlias);
        let condition = `(${rbacCondition})`;
        const params: any[] = [];
        let paramIndex = 1;

        if (filters.organization_id && ['ADMIN', 'OPS'].includes(user.role)) {
            condition += ` AND ${tableAlias}.organization_id = $${paramIndex++}`;
            params.push(filters.organization_id);
        }

        if (filters.agent_id) {
            condition += ` AND ${tableAlias}.agent_id = $${paramIndex++}`;
            params.push(filters.agent_id);
        }

        if (filters.date_from) {
            condition += ` AND ${tableAlias}.created_at >= $${paramIndex++}`;
            params.push(filters.date_from);
        }

        if (filters.date_to) {
            condition += ` AND ${tableAlias}.created_at <= $${paramIndex++}`;
            params.push(filters.date_to);
        }

        if (filters.carrier_status_normalized) {
            condition += ` AND ${tableAlias}.carrier_status_normalized = $${paramIndex++}`;
            params.push(filters.carrier_status_normalized);
        }

        if (filters.needs_agent_action === true || filters.needs_agent_action === 'true') {
            condition += ` AND ${tableAlias}.needs_agent_action = true`;
        }

        if (filters.needs_ops_action === true || filters.needs_ops_action === 'true') {
            condition += ` AND ${tableAlias}.needs_ops_action = true`;
        }

        if (filters.stale_only === true || filters.stale_only === 'true') {
            condition += ` AND ${tableAlias}.last_carrier_update_at < NOW() - INTERVAL '14 days'`;
        }

        if (filters.open_requirements_only === true || filters.open_requirements_only === 'true') {
            condition += ` AND EXISTS (SELECT 1 FROM carrier_case_requirements req WHERE req.application_id = ${tableAlias}.id AND req.status = 'OPEN')`;
        }

        // Payout and Reconciliation filters don't map directly to application table alias 'a' for all queries
        // but for cash visibility, they map to payout_batch_items and cash_reconciliation_entries.
        // We will pass these through and the specific methods will handle them.

        return { condition, params, paramIndex };
    }

    // ==========================================
    // OVERVIEW
    // ==========================================
    static async getExecutiveOverview(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                COUNT(*) FILTER (WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as active_pipeline_count,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized = 'SUBMITTED' OR a.carrier_status_normalized = 'IN_UNDERWRITING') as underwriting_count,
                COUNT(*) FILTER (WHERE a.needs_agent_action = true) as action_required_count,
                COUNT(*) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days' AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as stale_case_count
            FROM applications a
            WHERE ${condition}
        `;
        
        const res = await pool.query(query, params);
        
        // Expose cash separately as it spans orgs for ops
        const cashQuery = `
            SELECT COALESCE(SUM(expected_amount), 0) as total_exposure
            FROM payout_batch_items pbi
            WHERE pbi.status IN ('APPROVED', 'PARTIALLY_PAID', 'VARIANCE')
            ${!['ADMIN', 'OPS'].includes(user.role) ? `AND pbi.organization_id = '${user.organization_id}'` : ''}
        `;
        const cashRes = await pool.query(cashQuery);

        return {
            ...res.rows[0],
            payout_exposure: parseFloat(cashRes.rows[0].total_exposure)
        };
    }

    // ==========================================
    // PIPELINE FORECAST
    // ==========================================
    static async getPipelineForecast(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                COALESCE(carrier_status_normalized, 'PENDING_CARRIER_UPDATE') as status_bucket,
                COUNT(*) as count,
                SUM(COALESCE(annual_premium, 0)) as total_premium
            FROM applications a
            WHERE ${condition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN')
            GROUP BY 1
            ORDER BY 1
        `;
        
        const res = await pool.query(query, params);
        
        return {
            buckets: res.rows
        };
    }

    // ==========================================
    // AGING & RISK
    // ==========================================
    static async getCaseAgingSummary(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params, paramIndex } = this.applyFilters(user, filters, 'a');
        
        const aggregateQuery = `
            SELECT 
                COUNT(*) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days') as stale_update_count,
                COUNT(*) FILTER (WHERE a.carrier_status_normalized = 'IN_UNDERWRITING' AND a.last_carrier_update_at < NOW() - INTERVAL '30 days') as aged_underwriting_count,
                COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM carrier_case_requirements r WHERE r.application_id = a.id AND r.status = 'OPEN' AND r.created_at < NOW() - INTERVAL '7 days')) as aged_requirements_count
            FROM applications a
            WHERE ${condition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED'
        `;
        
        const aggRes = await pool.query(aggregateQuery, params);
        
        const drillDownQuery = `
            SELECT a.id, a.client_id, a.agent_id, c.first_name as client_first_name, c.last_name as client_last_name, u.first_name as agent_first_name, u.last_name as agent_last_name, a.carrier_status_normalized, a.last_carrier_update_at,
                   CASE 
                     WHEN a.last_carrier_update_at < NOW() - INTERVAL '30 days' THEN 'Extremely Stale'
                     WHEN a.last_carrier_update_at < NOW() - INTERVAL '14 days' THEN 'Stale Update'
                     ELSE 'Recent'
                   END as risk_reason
            FROM applications a
            LEFT JOIN clients c ON c.id = a.client_id
            LEFT JOIN users u ON u.id = a.agent_id
            WHERE ${condition} 
              AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN')
              AND a.carrier_status_normalized != 'PLACED'
              AND a.last_carrier_update_at < NOW() - INTERVAL '14 days'
            ORDER BY a.last_carrier_update_at ASC NULLS LAST
            LIMIT 10
        `;
        
        const drillRes = await pool.query(drillDownQuery, params);
        
        return {
            aggregates: aggRes.rows[0],
            top_aging_cases: drillRes.rows
        };
    }

    static async getRiskQueue(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        // Gather risky cases with explicit reasons
        const query = `
            WITH risk_flags AS (
                SELECT a.id, 
                       a.client_id, 
                       c.first_name as client_first_name, 
                       c.last_name as client_last_name,
                       u.first_name as agent_first_name,
                       u.last_name as agent_last_name,
                       a.last_carrier_update_at,
                       a.carrier_status_normalized,
                       (SELECT count(*) FROM carrier_case_requirements r WHERE r.application_id = a.id AND r.status = 'OPEN' AND r.created_at < NOW() - INTERVAL '7 days') as aged_reqs,
                       (SELECT count(*) FROM tasks t WHERE t.related_entity_id = a.id AND t.related_entity_type = 'APPLICATION' AND t.status != 'COMPLETED' AND t.due_at < NOW()) as overdue_tasks
                FROM applications a
                LEFT JOIN clients c ON c.id = a.client_id
                LEFT JOIN users u ON u.id = a.agent_id
                WHERE ${condition} AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED'
            )
            SELECT *,
                   CASE 
                     WHEN aged_reqs > 0 THEN 'Aged Requirement'
                     WHEN overdue_tasks > 0 THEN 'Overdue Task'
                     WHEN last_carrier_update_at < NOW() - INTERVAL '21 days' THEN 'Severe Stale Update'
                     ELSE 'Other Risk'
                   END as primary_risk_reason
            FROM risk_flags
            WHERE aged_reqs > 0 OR overdue_tasks > 0 OR last_carrier_update_at < NOW() - INTERVAL '21 days'
            ORDER BY last_carrier_update_at ASC NULLS LAST
            LIMIT 20
        `;
        
        const res = await pool.query(query, params);
        
        const counts = {
            aged_requirement: res.rows.filter(r => r.primary_risk_reason === 'Aged Requirement').length,
            overdue_task: res.rows.filter(r => r.primary_risk_reason === 'Overdue Task').length,
            severe_stale: res.rows.filter(r => r.primary_risk_reason === 'Severe Stale Update').length,
            total: res.rows.length
        };

        return {
            aggregate_counts: counts,
            cases: res.rows
        };
    }

    // ==========================================
    // CAPACITY PLANNING
    // ==========================================
    static async getCapacitySummary(user: any, filters: AnalyticsFilters = {}) {
        return this.getAgentWorkloadBreakdown(user, filters);
    }

    static async getAgentWorkloadBreakdown(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                a.agent_id,
                u.first_name,
                u.last_name,
                COUNT(a.id) FILTER (WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as active_cases,
                COUNT(a.id) FILTER (WHERE a.needs_agent_action = true) as needs_action_cases,
                COUNT(a.id) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days' AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as stale_cases,
                (SELECT COUNT(r.id) FROM carrier_case_requirements r JOIN applications app ON r.application_id = app.id WHERE app.agent_id = a.agent_id AND r.status = 'OPEN' AND app.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND app.carrier_status_normalized != 'PLACED') as open_requirements,
                (SELECT COUNT(t.id) FROM tasks t JOIN applications app ON t.related_entity_id = app.id WHERE t.related_entity_type = 'APPLICATION' AND app.agent_id = a.agent_id AND t.status != 'COMPLETED' AND t.due_at < NOW()) as overdue_tasks
            FROM applications a
            LEFT JOIN users u ON a.agent_id = u.id
            WHERE ${condition}
            GROUP BY a.agent_id, u.first_name, u.last_name
            ORDER BY active_cases DESC
            LIMIT 50
        `;
        
        const res = await pool.query(query, params);
        
        const mapped = res.rows.map(r => {
            // deterministic simple index
            const workload_index = (parseInt(r.active_cases)*1) + (parseInt(r.needs_action_cases)*3) + (parseInt(r.open_requirements)*2) + (parseInt(r.overdue_tasks)*4);
            return {
                ...r,
                workload_index
            };
        });
        
        return {
            agents: mapped
        };
    }

    // ==========================================
    // AGENCY ROLLUPS
    // ==========================================
    static async getAgencyRollup(user: any, filters: AnalyticsFilters = {}) {
        const { condition, params } = this.applyFilters(user, filters, 'a');
        
        const query = `
            SELECT 
                a.organization_id,
                org.name as organization_name,
                COUNT(a.id) FILTER (WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as active_cases,
                COUNT(a.id) FILTER (WHERE a.needs_agent_action = true) as needs_action_cases,
                COUNT(a.id) FILTER (WHERE a.last_carrier_update_at < NOW() - INTERVAL '14 days' AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN') AND a.carrier_status_normalized != 'PLACED') as stale_cases
            FROM applications a
            LEFT JOIN organizations org ON a.organization_id = org.id
            WHERE ${condition}
            GROUP BY a.organization_id, org.name
            ORDER BY active_cases DESC
        `;
        
        const res = await pool.query(query, params);
        
        return {
            agencies: res.rows
        };
    }

    // ==========================================
    // CASH VISIBILITY
    // ==========================================
    static async getCashVisibilitySummary(user: any, filters: AnalyticsFilters = {}) {
        let orgCondition = '';
        const params: any[] = [];
        let paramIdx = 1;

        if (!['ADMIN', 'OPS'].includes(user.role)) {
            orgCondition = `AND organization_id = $${paramIdx++}`;
            params.push(user.organization_id);
        } else if (filters.organization_id) {
            orgCondition = `AND organization_id = $${paramIdx++}`;
            params.push(filters.organization_id);
        }

        let itemsQuery = `
            SELECT 
                SUM(approved_amount) FILTER (WHERE status = 'APPROVED') as approved_unpaid_exposure,
                SUM(approved_amount - paid_amount) FILTER (WHERE status = 'PARTIALLY_PAID') as partial_unpaid_exposure,
                SUM(variance_amount) FILTER (WHERE status = 'VARIANCE') as variance_reconciling_exposure
            FROM payout_batch_items
            WHERE 1=1 ${orgCondition}
        `;
        
        if (filters.payout_status) {
            itemsQuery = itemsQuery.replace('WHERE 1=1', `WHERE 1=1 AND status = $${paramIdx++}`);
            params.push(filters.payout_status);
        }
        
        const itemsRes = await pool.query(itemsQuery, params);
        
        const disbQuery = `
            SELECT COALESCE(SUM(gross_amount), 0) as total_volume
            FROM disbursements
            WHERE paid_at >= NOW() - INTERVAL '30 days'
            ${orgCondition}
        `;
        
        const disbRes = await pool.query(disbQuery, params);
        
        return {
            approved_unpaid_exposure: parseFloat(itemsRes.rows[0].approved_unpaid_exposure || '0'),
            partial_unpaid_exposure: parseFloat(itemsRes.rows[0].partial_unpaid_exposure || '0'),
            variance_reconciling_exposure: parseFloat(itemsRes.rows[0].variance_reconciling_exposure || '0'),
            recent_disbursement_volume_30d: parseFloat(disbRes.rows[0].total_volume || '0')
        };
    }
}
