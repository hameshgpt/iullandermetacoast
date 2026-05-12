import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';

export class HierarchyRollupService {

    private static timezoneOffset = `AT TIME ZONE 'America/New_York'`;
    private static businessDate = `(NOW() AT TIME ZONE 'America/New_York')::date`;

    private static getScopeCte(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', params: any[]) {
        const userId = user.id;
        const orgId = (user as any).organization_id;

        let whereClause = '';
        switch (scopeType) {
            case 'GLOBAL':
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

    private static buildRollupQuery(
        user: AppUser, 
        filters: any, 
        scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY',
        groupBy: 'agent_id' | 'manager_id' | 'organization_id' | 'global'
    ) {
        const params: any[] = [];
        let dateFilter = '';
        if (filters.issue_date_from) {
            params.push(filters.issue_date_from);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date >= $${params.length}::date`;
        }
        if (filters.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date <= $${params.length}::date`;
        }
        if (filters.carrier_id) {
            params.push(filters.carrier_id);
            dateFilter += ` AND p.carrier_id = $${params.length}`;
        }

        let selectGroup = '';
        let joinGroup = '';
        let groupByClause = '';
        
        if (groupBy === 'agent_id') {
            selectGroup = `su.agent_id as grouping_id, MAX(u.first_name || ' ' || u.last_name) as grouping_name`;
            joinGroup = `JOIN users u ON su.agent_id = u.id`;
            groupByClause = `GROUP BY su.agent_id`;
        } else if (groupBy === 'manager_id') {
            selectGroup = `su.manager_id as grouping_id, MAX(m.first_name || ' ' || m.last_name) as grouping_name`;
            joinGroup = `LEFT JOIN users m ON su.manager_id = m.id`;
            groupByClause = `GROUP BY su.manager_id`;
        } else if (groupBy === 'organization_id') {
            selectGroup = `su.organization_id as grouping_id, MAX(o.name) as grouping_name`;
            joinGroup = `LEFT JOIN organizations o ON su.organization_id = o.id`;
            groupByClause = `GROUP BY su.organization_id`;
        } else {
            selectGroup = `'global' as grouping_id, 'Global' as grouping_name`;
            groupByClause = ``;
        }

        let spendDateFilter = '';
        if (filters.issue_date_from) {
            spendDateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date >= $${params.indexOf(filters.issue_date_from) + 1}::date`;
        }
        if (filters.issue_date_to) {
            spendDateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date <= $${params.indexOf(filters.issue_date_to) + 1}::date`;
        }

        const query = `
            ${this.getScopeCte(user, scopeType, params)},
            policy_metrics AS (
                SELECT 
                    p.agent_id,
                    COUNT(p.id) as issued_policies,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END) as active_policies,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '30 days' THEN 1 END) as eligible_30,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '30 days' THEN 1 END) as retained_30,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '60 days' THEN 1 END) as eligible_60,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '60 days' THEN 1 END) as retained_60,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '90 days' THEN 1 END) as eligible_90,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '90 days' THEN 1 END) as retained_90,
                    
                    COUNT(CASE WHEN p.retention_status IN ('IN_FORCE','LAPSED','CANCELLED') AND p.effective_date <= ${this.businessDate} - INTERVAL '6 months' THEN 1 END) as eligible_6m,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' AND p.effective_date <= ${this.businessDate} - INTERVAL '6 months' THEN 1 END) as retained_6m,
                    
                    COUNT(CASE WHEN p.retention_status = 'LAPSED' THEN 1 END) as early_lapse_count,
                    COUNT(CASE WHEN p.reinstatement_date IS NOT NULL THEN 1 END) as reinstatement_count

                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY p.agent_id
            ),
            commission_metrics AS (
                SELECT 
                    pc.agent_id,
                    SUM(COALESCE(pc.estimated_commission, 0)) as gross_commission,
                    SUM(CASE WHEN pc.commission_status = 'PAID' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission,
                    SUM(CASE WHEN pc.commission_status = 'PENDING' THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as pending_commission_amount,
                    SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as status_chargeback_amount,
                    SUM(COALESCE(pc.agency_net_override_spread, 0)) as override_spread_generated
                FROM policy_commissions pc
                INNER JOIN policies p ON pc.policy_id = p.id
                INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY pc.agent_id
            ),
            accounting_metrics AS (
                SELECT
                    cc.agent_id,
                    SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as accounting_reversal_amount,
                    SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as accounting_recovery_amount
                FROM chargeback_cases cc
                JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                GROUP BY cc.agent_id
            ),
            ad_spend_metrics AS (
                SELECT 
                    sa.agent_id,
                    SUM(COALESCE(sa.allocated_amount, 0)) as allocated_ad_spend
                FROM spend_allocations sa
                INNER JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                INNER JOIN scoped_users su ON sa.agent_id = su.agent_id
                WHERE 1=1 ${spendDateFilter}
                GROUP BY sa.agent_id
            ),
            payout_exposure_metrics AS (
                SELECT 
                    pbi.payee_user_id as agent_id,
                    SUM(CASE WHEN pbi.status IN ('APPROVED', 'PARTIALLY_PAID') THEN COALESCE(pbi.approved_amount, 0) - COALESCE(pbi.paid_amount, 0) ELSE 0 END) as unpaid_payout_exposure,
                    SUM(CASE WHEN pbi.status = 'PARTIALLY_PAID' THEN COALESCE(pbi.paid_amount, 0) ELSE 0 END) as partial_payout_exposure,
                    SUM(COALESCE(pbi.variance_amount, 0)) as variance_exposure
                FROM payout_batch_items pbi
                INNER JOIN scoped_users su ON pbi.payee_user_id = su.agent_id
                WHERE pbi.status NOT IN ('CANCELLED', 'DRAFT')
                GROUP BY pbi.payee_user_id
            )
            SELECT 
                ${selectGroup},
                
                SUM(COALESCE(pm.issued_policies, 0))::int as issued_policies,
                SUM(COALESCE(pm.active_policies, 0))::int as active_policies,
                
                SUM(COALESCE(pm.eligible_30, 0))::int as eligible_30,
                SUM(COALESCE(pm.retained_30, 0))::int as retained_30,
                SUM(COALESCE(pm.eligible_60, 0))::int as eligible_60,
                SUM(COALESCE(pm.retained_60, 0))::int as retained_60,
                SUM(COALESCE(pm.eligible_90, 0))::int as eligible_90,
                SUM(COALESCE(pm.retained_90, 0))::int as retained_90,
                SUM(COALESCE(pm.eligible_6m, 0))::int as eligible_6m,
                SUM(COALESCE(pm.retained_6m, 0))::int as retained_6m,
                SUM(COALESCE(pm.early_lapse_count, 0))::int as early_lapse_count,
                SUM(COALESCE(pm.reinstatement_count, 0))::int as reinstatement_count,

                SUM(COALESCE(cm.gross_commission, 0))::numeric(12,2) as gross_commission,
                SUM(COALESCE(cm.paid_commission, 0))::numeric(12,2) as paid_commission,
                SUM(COALESCE(cm.pending_commission_amount, 0))::numeric(12,2) as pending_commission_amount,
                SUM(COALESCE(cm.status_chargeback_amount, 0))::numeric(12,2) as status_chargeback_amount,
                SUM(COALESCE(acm.accounting_reversal_amount, 0))::numeric(12,2) as accounting_reversal_amount,
                SUM(COALESCE(cm.override_spread_generated, 0))::numeric(12,2) as override_spread_generated,

                SUM(COALESCE(pem.unpaid_payout_exposure, 0))::numeric(12,2) as unpaid_payout_exposure,
                SUM(COALESCE(pem.partial_payout_exposure, 0))::numeric(12,2) as partial_payout_exposure,
                SUM(COALESCE(pem.variance_exposure, 0))::numeric(12,2) as variance_exposure,

                SUM(COALESCE(am.allocated_ad_spend, 0))::numeric(12,2) as allocated_ad_spend,
                
                (SUM(COALESCE(cm.gross_commission, 0)) - SUM(COALESCE(acm.accounting_reversal_amount, 0)) + SUM(COALESCE(acm.accounting_recovery_amount, 0)))::numeric(12,2) as net_after_chargebacks,
                (SUM(COALESCE(cm.gross_commission, 0)) - SUM(COALESCE(acm.accounting_reversal_amount, 0)) + SUM(COALESCE(acm.accounting_recovery_amount, 0)) - SUM(COALESCE(am.allocated_ad_spend, 0)))::numeric(12,2) as net_after_chargebacks_and_ad_spend,
                
                CASE WHEN SUM(COALESCE(pm.issued_policies, 0)) > 0 
                     THEN (SUM(COALESCE(am.allocated_ad_spend, 0)) / SUM(COALESCE(pm.issued_policies, 0)))::numeric(12,2) 
                     ELSE 0.00 END as cpa_issued

            FROM scoped_users su
            ${joinGroup}
            LEFT JOIN policy_metrics pm ON su.agent_id = pm.agent_id
            LEFT JOIN commission_metrics cm ON su.agent_id = cm.agent_id
            LEFT JOIN ad_spend_metrics am ON su.agent_id = am.agent_id
            LEFT JOIN payout_exposure_metrics pem ON su.agent_id = pem.agent_id
            LEFT JOIN accounting_metrics acm ON su.agent_id = acm.agent_id
            
            ${groupByClause}
            ORDER BY net_after_chargebacks_and_ad_spend DESC NULLS LAST
        `;

        return { query, params };
    }

    public static async getHierarchyOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'global');
        const res = await pool.query(query, params);
        return res.rows[0] || null;
    }

    public static async getProducerEconomics(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'agent_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getManagerRollups(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'manager_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getAgencyRollups(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const { query, params } = this.buildRollupQuery(user, filters, scopeType, 'organization_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getCarrierRollups(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        const params: any[] = [];
        let dateFilter = '';
        if (filters.issue_date_from) {
            params.push(filters.issue_date_from);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date >= $${params.length}::date`;
        }
        if (filters.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter += ` AND (p.effective_date::timestamp ${this.timezoneOffset})::date <= $${params.length}::date`;
        }

        const query = `
            ${this.getScopeCte(user, scopeType, params)},
            policy_metrics AS (
                SELECT 
                    p.carrier_id,
                    COUNT(p.id) as issued_policies,
                    COUNT(CASE WHEN p.retention_status = 'IN_FORCE' THEN 1 END) as active_policies,
                    COUNT(CASE WHEN p.retention_status = 'LAPSED' THEN 1 END) as early_lapse_count,
                    COUNT(CASE WHEN p.reinstatement_date IS NOT NULL THEN 1 END) as reinstatement_count
                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY p.carrier_id
            ),
            commission_metrics AS (
                SELECT 
                    p.carrier_id,
                    SUM(COALESCE(pc.estimated_commission, 0)) as gross_commission,
                    SUM(CASE WHEN pc.commission_status = 'PAID' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as paid_commission,
                    SUM(CASE WHEN pc.commission_status = 'PENDING' THEN COALESCE(pc.estimated_commission, 0) ELSE 0 END) as pending_commission_amount,
                    SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN COALESCE(pc.paid_commission, 0) ELSE 0 END) as status_chargeback_amount,
                    SUM(COALESCE(pc.agency_net_override_spread, 0)) as override_spread_generated
                FROM policy_commissions pc
                INNER JOIN policies p ON pc.policy_id = p.id
                INNER JOIN scoped_users su ON pc.agent_id = su.agent_id
                WHERE 1=1 ${dateFilter}
                GROUP BY p.carrier_id
            ),
            accounting_metrics AS (
                SELECT
                    p.carrier_id,
                    SUM(CASE WHEN ce.entry_type = 'REVERSAL' THEN ce.amount ELSE 0 END) as accounting_reversal_amount,
                    SUM(CASE WHEN ce.entry_type = 'RECOVERY' THEN ce.amount ELSE 0 END) as accounting_recovery_amount
                FROM chargeback_cases cc
                JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                INNER JOIN policies p ON cc.policy_id = p.id
                INNER JOIN scoped_users su ON cc.agent_id = su.agent_id
                GROUP BY p.carrier_id
            )
            SELECT 
                c.id as grouping_id,
                c.name as grouping_name,
                COALESCE(pm.issued_policies, 0)::int as issued_policies,
                COALESCE(pm.active_policies, 0)::int as active_policies,
                COALESCE(pm.early_lapse_count, 0)::int as early_lapse_count,
                COALESCE(pm.reinstatement_count, 0)::int as reinstatement_count,
                COALESCE(cm.gross_commission, 0)::numeric(12,2) as gross_commission,
                COALESCE(cm.paid_commission, 0)::numeric(12,2) as paid_commission,
                COALESCE(cm.pending_commission_amount, 0)::numeric(12,2) as pending_commission_amount,
                COALESCE(cm.status_chargeback_amount, 0)::numeric(12,2) as status_chargeback_amount,
                COALESCE(acm.accounting_reversal_amount, 0)::numeric(12,2) as accounting_reversal_amount,
                COALESCE(cm.override_spread_generated, 0)::numeric(12,2) as override_spread_generated,
                (COALESCE(cm.gross_commission, 0) - COALESCE(acm.accounting_reversal_amount, 0) + COALESCE(acm.accounting_recovery_amount, 0))::numeric(12,2) as net_after_chargebacks
            FROM carriers c
            INNER JOIN policy_metrics pm ON c.id = pm.carrier_id
            LEFT JOIN commission_metrics cm ON c.id = cm.carrier_id
            LEFT JOIN accounting_metrics acm ON c.id = acm.carrier_id
            ORDER BY net_after_chargebacks DESC NULLS LAST
        `;
        const res = await pool.query(query, params);
        return res.rows;
    }
    
    public static async getOverrideEconomics(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        return this.getManagerRollups(user, filters, scopeType);
    }

    public static async getChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        return this.getProducerEconomics(user, filters, scopeType);
    }
}
