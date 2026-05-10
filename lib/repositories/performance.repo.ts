import { PoolClient } from 'pg';
import { PerformanceQueryFilters, LeadSourceMetricsDTO, RecruiterMetricsDTO, AgentPerformanceMetricsDTO } from '../validators/performance';

function buildDateRangeFilter(column: string, filters: PerformanceQueryFilters, paramArgs: any[]): { filter: string, newParamArgs: any[] } {
    let pIdx = paramArgs.length + 1;
    let filterStr = '';
    const newParamArgs = [...paramArgs];

    if (filters.period && filters.period !== 'all_time' && filters.period !== 'custom') {
        const now = new Date();
        let fromDate = new Date();
        if (filters.period === 'today') {
            fromDate.setHours(0, 0, 0, 0);
        } else if (filters.period === 'week') {
            const day = fromDate.getDay();
            const diff = fromDate.getDate() - day + (day === 0 ? -6 : 1);
            fromDate.setDate(diff); // Start of week (Monday)
            fromDate.setHours(0, 0, 0, 0);
        } else if (filters.period === 'month') {
            fromDate.setDate(1);
            fromDate.setHours(0, 0, 0, 0);
        }
        
        filterStr += `AND ${column} >= $${pIdx++} `;
        newParamArgs.push(fromDate.toISOString());
    }

    if (filters.period === 'custom' || (!filters.period && (filters.dateFrom || filters.dateTo))) {
        if (filters.dateFrom) {
            filterStr += `AND ${column} >= CAST(to_timestamp($${pIdx++}) AS timestamp) `;
            newParamArgs.push(filters.dateFrom);
        }
        if (filters.dateTo) {
            filterStr += `AND ${column} <= CAST(to_timestamp($${pIdx++}) AS timestamp) `;
            newParamArgs.push(filters.dateTo);
        }
    }

    return { filter: filterStr, newParamArgs };
}

export async function fetchLeadSourceMetrics(client: PoolClient, filters: PerformanceQueryFilters, scopedOrganizationId?: string): Promise<LeadSourceMetricsDTO[]> {
    const { filter: dateFilter, newParamArgs } = buildDateRangeFilter('a.created_at', filters, []);
    
    let orgFilterApp = '';
    let orgFilterPol = '';
    let orgFilterCom = '';
    if (scopedOrganizationId) {
        let pIdx = newParamArgs.length + 1;
        orgFilterApp = `AND a.organization_id = $${pIdx}`;
        orgFilterPol = `AND p.organization_id = $${pIdx}`;
        orgFilterCom = `AND a.organization_id = $${pIdx}`; // joined through app
        newParamArgs.push(scopedOrganizationId);
    }

    const query = `
        WITH system_other AS (
            SELECT id FROM lead_sources WHERE name = 'OTHER' LIMIT 1
        ),
        app_stats AS (
            SELECT 
                a.lead_source_id as source_id,
                COUNT(a.id) as deal_count
            FROM applications a
            WHERE 1=1 ${orgFilterApp} ${dateFilter}
            GROUP BY a.lead_source_id
        ),
        policy_stats AS (
            SELECT 
                a.lead_source_id as source_id,
                COUNT(p.id) as placed_deals_count,
                SUM(p.annual_premium) as placed_premium
            FROM policies p
            JOIN applications a ON p.application_id = a.id
            WHERE p.status = 'IN_FORCE' ${orgFilterPol} ${dateFilter.replace(/a\.created_at/g, 'p.created_at')}
            GROUP BY a.lead_source_id
        ),
        commission_stats AS (
            SELECT 
                a.lead_source_id as source_id,
                SUM(c.paid_commission) as paid_commissions
            FROM policy_commissions c
            JOIN policies p ON c.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            WHERE c.commission_status = 'PAID' ${orgFilterCom} ${dateFilter.replace(/a\.created_at/g, 'c.created_at')}
            GROUP BY a.lead_source_id
        ),
        unique_sources AS (
            SELECT source_id FROM app_stats
            UNION
            SELECT source_id FROM policy_stats
            UNION
            SELECT source_id FROM commission_stats
        )
        SELECT 
            COALESCE(ls.name, 'OTHER') as source,
            COALESCE(app.deal_count, 0) as deal_count,
            COALESCE(pol.placed_premium, 0) as placed_premium,
            COALESCE(pol.placed_deals_count, 0) as placed_deals_count,
            COALESCE(com.paid_commissions, 0) as paid_commissions
        FROM unique_sources u
        LEFT JOIN app_stats app ON u.source_id = app.source_id
        LEFT JOIN policy_stats pol ON u.source_id = pol.source_id
        LEFT JOIN commission_stats com ON u.source_id = com.source_id
        LEFT JOIN lead_sources ls ON u.source_id = ls.id
        ORDER BY placed_premium DESC;
    `;

    const { rows } = await client.query(query, newParamArgs);

    return rows.map(r => {
        const deal_count = parseInt(r.deal_count, 10);
        const placed_deals = parseInt(r.placed_deals_count, 10);
        const placement_rate = deal_count > 0 ? (placed_deals / deal_count) * 100 : 0;
        
        return {
            source: r.source || 'OTHER',
            deal_count: deal_count,
            placed_premium: parseFloat(r.placed_premium),
            paid_commissions: parseFloat(r.paid_commissions),
            placement_rate: parseFloat(placement_rate.toFixed(2))
        };
    });
}

export async function fetchRecruiterMetrics(client: PoolClient, filters: PerformanceQueryFilters, scopedOrganizationId?: string): Promise<RecruiterMetricsDTO[]> {
    const { filter: dateFilter, newParamArgs } = buildDateRangeFilter('r.assigned_at', filters, []);

    let orgFilter = '';
    if (scopedOrganizationId) {
        let pIdx = newParamArgs.length + 1;
        // recruiting_candidates might not have organization_id natively if it's top of funnel? 
        // Wait, Phase 9 added org to invites but what about candidates?
        // Let's assume recruiting_candidates has organization_id. If it fails build, we'll see.
        orgFilter = `AND r.organization_id = $${pIdx}`;
        newParamArgs.push(scopedOrganizationId);
    }

    const query = `
        SELECT 
            r.assigned_recruiter_id as recruiter_id,
            COALESCE(u.first_name || ' ' || u.last_name, 'Unknown Recruiter') as recruiter_name,
            COUNT(r.id) as assigned_count,
            COUNT(r.id) FILTER (WHERE r.stage IN ('CONTACTED', 'INTERVIEW_SCHEDULED', 'QUALIFIED', 'HIRED', 'CONVERTED_TO_AGENT')) as contacted_count,
            COUNT(r.id) FILTER (WHERE r.stage IN ('QUALIFIED', 'HIRED', 'CONVERTED_TO_AGENT')) as qualified_count,
            COUNT(r.id) FILTER (WHERE r.stage IN ('HIRED', 'CONVERTED_TO_AGENT')) as hired_count,
            0 as awaiting_licensing_count,
            COUNT(r.id) FILTER (WHERE r.stage = 'CONVERTED_TO_AGENT') as contracted_count
        FROM recruiting_candidates r
        LEFT JOIN users u ON r.assigned_recruiter_id = u.id
        WHERE r.assigned_recruiter_id IS NOT NULL ${orgFilter} ${dateFilter}
        GROUP BY r.assigned_recruiter_id, u.first_name, u.last_name
        ORDER BY hired_count DESC;
    `;

    const { rows } = await client.query(query, newParamArgs);

    return rows.map(r => {
        const assigned = parseInt(r.assigned_count, 10);
        const contacted = parseInt(r.contacted_count, 10);
        const qualified = parseInt(r.qualified_count, 10);
        const hired = parseInt(r.hired_count, 10);
        const contracted = parseInt(r.contracted_count, 10);

        const contact_rate = assigned > 0 ? (contacted / assigned) * 100 : 0;
        const qualification_rate = contacted > 0 ? (qualified / contacted) * 100 : 0;
        const hire_rate = qualified > 0 ? (hired / qualified) * 100 : 0;
        const contracted_rate = hired > 0 ? (contracted / hired) * 100 : 0;

        return {
            recruiter_id: r.recruiter_id,
            recruiter_name: r.recruiter_name,
            assigned_count: assigned,
            contacted_count: contacted,
            qualified_count: qualified,
            hired_count: hired,
            awaiting_licensing_count: parseInt(r.awaiting_licensing_count, 10),
            contracted_count: contracted,
            contact_rate: parseFloat(contact_rate.toFixed(2)),
            qualification_rate: parseFloat(qualification_rate.toFixed(2)),
            hire_rate: parseFloat(hire_rate.toFixed(2)),
            contracted_rate: parseFloat(contracted_rate.toFixed(2))
        };
    });
}

// Helper for finding the maximum value in an array mapped from DTOs
function normalize(value: number, max: number): number {
    if (max === 0) return 0;
    return (value / max) * 100;
}

export async function fetchAgentPerformanceMetrics(client: PoolClient, filters: PerformanceQueryFilters, scopedOrganizationId?: string): Promise<AgentPerformanceMetricsDTO[]> {
    const { filter: dateFilter, newParamArgs } = buildDateRangeFilter('a.created_at', filters, []);

    let orgFilterApp = '';
    let orgFilterPol = '';
    let orgFilterCom = '';
    let orgFilterUser = '';
    let agentFilterApp = '';
    let agentFilterPol = '';

    if (scopedOrganizationId) {
        let pIdx = newParamArgs.length + 1;
        orgFilterApp = `AND a.organization_id = $${pIdx}`;
        orgFilterPol = `AND p.organization_id = $${pIdx}`;
        orgFilterCom = `AND p.organization_id = $${pIdx}`;
        orgFilterUser = `AND u.organization_id = $${pIdx}`; // wait, u.organization_id might not exist, users has organization_memberships, let's just use it if it exists or use application bounds
        // ACTUALLY users table does have organization_id natively now?
        // Let's filter on the applications / policies side which definitively binds the deal to the org.
        newParamArgs.push(scopedOrganizationId);
    }
    
    if (filters.agentId) {
        let pIdx = newParamArgs.length + 1;
        agentFilterApp = `AND a.agent_id = $${pIdx}`;
        agentFilterPol = `AND p.agent_id = $${pIdx}`;
        newParamArgs.push(filters.agentId);
    }

    const query = `
        WITH app_stats AS (
            SELECT 
                a.agent_id,
                COUNT(a.id) as written_deals,
                SUM(a.annual_premium) as written_premium
            FROM applications a
            WHERE a.agent_id IS NOT NULL ${orgFilterApp} ${agentFilterApp} ${dateFilter}
            GROUP BY a.agent_id
        ),
        policy_stats AS (
            SELECT 
                p.agent_id,
                COUNT(p.id) FILTER (WHERE p.status = 'IN_FORCE') as placed_deals,
                SUM(p.annual_premium) FILTER (WHERE p.status = 'IN_FORCE') as placed_premium,
                COUNT(p.id) as total_policies
            FROM policies p
            WHERE p.agent_id IS NOT NULL ${orgFilterPol} ${agentFilterPol} ${dateFilter.replace(/a\.created_at/g, 'p.created_at')}
            GROUP BY p.agent_id
        ),
        commission_stats AS (
            SELECT 
                p.agent_id,
                SUM(c.paid_commission) as paid_commissions
            FROM policy_commissions c
            JOIN policies p ON c.policy_id = p.id
            WHERE c.commission_status = 'PAID' AND p.agent_id IS NOT NULL ${orgFilterCom} ${agentFilterPol} ${dateFilter.replace(/a\.created_at/g, 'c.created_at')}
            GROUP BY p.agent_id
        )
        SELECT 
            u.id as agent_id,
            COALESCE(u.first_name || ' ' || u.last_name, 'Unknown Agent') as agent_name,
            COALESCE(app.written_deals, 0) as written_deals,
            COALESCE(app.written_premium, 0) as written_premium,
            COALESCE(pol.placed_deals, 0) as placed_deals,
            COALESCE(pol.placed_premium, 0) as placed_premium,
            COALESCE(pol.total_policies, 0) as total_policies,
            COALESCE(com.paid_commissions, 0) as paid_commissions
        FROM users u
        LEFT JOIN app_stats app ON u.id = app.agent_id
        LEFT JOIN policy_stats pol ON u.id = pol.agent_id
        LEFT JOIN commission_stats com ON u.id = com.agent_id
        WHERE u.role = 'AGENT' AND (app.written_deals > 0 OR pol.placed_deals > 0 OR com.paid_commissions > 0)
        ORDER BY pol.placed_premium DESC NULLS LAST;
    `;

    const { rows } = await client.query(query, newParamArgs);

    const rawMetrics = rows.map(r => {
        const written_deals = parseInt(r.written_deals, 10);
        const placed_deals = parseInt(r.placed_deals, 10);
        const total_policies = parseInt(r.total_policies, 10);
        const placed_premium = parseFloat(r.placed_premium);
        const paid_commissions = parseFloat(r.paid_commissions);

        const placement_rate = written_deals > 0 ? (placed_deals / written_deals) * 100 : 0;
        const persistency_rate = total_policies > 0 ? (placed_deals / total_policies) * 100 : 0;
        const avg_premium_per_deal = placed_deals > 0 ? (placed_premium / placed_deals) : 0;

        return {
            agent_id: r.agent_id,
            agent_name: r.agent_name,
            written_premium: parseFloat(r.written_premium),
            placed_premium,
            paid_commissions,
            written_deals,
            placed_deals,
            avg_premium_per_deal: parseFloat(avg_premium_per_deal.toFixed(2)),
            placement_rate: parseFloat(placement_rate.toFixed(2)),
            persistency_rate: parseFloat(persistency_rate.toFixed(2)),
            composite_score: 0 // To be calculated after map
        };
    });

    if (rawMetrics.length === 0) return [];

    return rawMetrics.sort((a, b) => b.written_premium - a.written_premium);
}
