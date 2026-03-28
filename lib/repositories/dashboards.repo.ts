import { PoolClient } from 'pg';
import { DashboardQueryFilters, KpiSummaryDto, QueueSummaryDto, ConversionMetricsDto } from '../validators/dashboards';

export async function fetchQueueSummary(client: PoolClient, agentId?: string): Promise<QueueSummaryDto> {
    const agentFilter = agentId ? `AND agent_id = $1` : ``;
    const params = agentId ? [agentId] : [];

    const { rows: pdRows } = await client.query(`SELECT COUNT(*) FROM applications WHERE scheduled_draft_date > NOW() ${agentFilter};`, params);
    const { rows: uwRows } = await client.query(`SELECT COUNT(*) FROM applications WHERE referred_to_underwriting = true ${agentFilter};`, params);
    const { rows: importRows } = await client.query(`SELECT COUNT(*) FROM carrier_imports WHERE status IN ('RECONCILIATION_REQUIRED', 'FAILED');`);
    
    // Add Needs Review Queue mapping, conditionally applying the standard scope filter if requested
    const { rows: nrRows } = await client.query(`SELECT COUNT(*) FROM policy_commissions WHERE comp_status = 'NEEDS_REVIEW' ${agentFilter};`, params);

    return {
        post_dated_applications: parseInt(pdRows[0].count, 10),
        underwriting_referrals: parseInt(uwRows[0].count, 10),
        reconciliation_imports: parseInt(importRows[0].count, 10),
        needs_review_commissions: parseInt(nrRows[0].count, 10)
    };
}

export async function fetchRecentApplications(client: PoolClient, scopedAgentId?: string) {
    const params = scopedAgentId ? [scopedAgentId] : [];
    const filter = scopedAgentId ? `WHERE a.agent_id = $1` : ``;
    const { rows } = await client.query(`
        SELECT a.id, c.first_name, c.last_name, a.annual_premium, a.status, a.created_at, a.product_type 
        FROM applications a 
        JOIN clients c ON a.client_id = c.id
        ${filter} 
        ORDER BY a.created_at DESC LIMIT 5;
    `, params);
    return rows;
}

export async function fetchProductionMetrics(client: PoolClient, filters: DashboardQueryFilters, scopedAgentId?: string) {
    const paramArgs: any[] = [];
    let pIdx = 1;
    let agentFilter = '';
    
    if (scopedAgentId) { 
        agentFilter = `AND agent_id = $${pIdx++} `; 
        paramArgs.push(scopedAgentId); 
    }

    let dateProps: { from?: number; to?: number } = {};
    if (filters.dateFrom) { dateProps.from = pIdx++; paramArgs.push(filters.dateFrom); }
    if (filters.dateTo) { dateProps.to = pIdx++; paramArgs.push(filters.dateTo); }

    const getDateFilter = (column: string) => {
        let f = '';
        if (dateProps.from) f += `AND ${column} >= $${dateProps.from} `;
        if (dateProps.to) f += `AND ${column} < $${dateProps.to} `;
        return f;
    };

    const policyAgentFilter = agentFilter.replace('agent_id', 'p.agent_id');

    // Leads (Decoupled from agent mapping logic completely because leads are global intake arrays, preventing crash)
    const { rows: leads } = await client.query(`SELECT COUNT(*) FROM leads WHERE 1=1 ${getDateFilter('created_at')};`, dateProps.from || dateProps.to ? paramArgs.filter(a => typeof a !== 'string') : []);
    
    // Written Production (Active and Eligible Only)
    const { rows: written } = await client.query(`SELECT COUNT(*) as apps_count, COALESCE(SUM(annual_premium), 0) as premium FROM applications WHERE 1=1 ${agentFilter} ${getDateFilter('submission_date')} AND (payment_timing = 'PAID_TODAY' OR scheduled_draft_date <= NOW());`, paramArgs);

    // Post-Dated Production (Hidden from Live Tracking)
    const { rows: postDated } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as premium FROM applications WHERE 1=1 ${agentFilter} ${getDateFilter('submission_date')} AND payment_timing = 'POST_DATED' AND (scheduled_draft_date IS NULL OR scheduled_draft_date > NOW());`, paramArgs);

    // Placed Production
    const { rows: placed } = await client.query(`SELECT COUNT(*) as policy_count, COALESCE(SUM(p.annual_premium), 0) as premium FROM policies p WHERE p.status = 'IN_FORCE' ${policyAgentFilter} ${getDateFilter('p.effective_date')};`, paramArgs);

    // PIF (Policies In Force) strictly non-date bound active ledger count
    const pifParams = scopedAgentId ? [scopedAgentId] : [];
    const pifAgentFilter = scopedAgentId ? `AND p.agent_id = $1` : ``;
    const { rows: pif } = await client.query(`SELECT COUNT(*) as pif_count FROM policies p WHERE p.status = 'IN_FORCE' ${pifAgentFilter};`, pifParams);

    // Paid Commissions
    const { rows: comms } = await client.query(`SELECT COALESCE(SUM(c.paid_commission), 0) as paid FROM policy_commissions c JOIN policies p ON c.policy_id = p.id WHERE c.commission_status = 'PAID' ${policyAgentFilter} ${getDateFilter('c.carrier_statement_date')};`, paramArgs);

    // Performance Records (Largest Premium, Best Day, Best Month)
    const { rows: largestPremium } = await client.query(`SELECT COALESCE(MAX(annual_premium), 0) as max_prem FROM applications WHERE 1=1 ${agentFilter} ${getDateFilter('submission_date')};`, paramArgs);
    const { rows: bestDay } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as daily_sum FROM applications WHERE 1=1 ${agentFilter} GROUP BY DATE(submission_date) ORDER BY daily_sum DESC LIMIT 1;`, paramArgs);
    const { rows: bestWeek } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as weekly_sum FROM applications WHERE 1=1 ${agentFilter} GROUP BY DATE_TRUNC('week', submission_date) ORDER BY weekly_sum DESC LIMIT 1;`, paramArgs);
    const { rows: bestMonth } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as monthly_sum FROM applications WHERE 1=1 ${agentFilter} GROUP BY DATE_TRUNC('month', submission_date) ORDER BY monthly_sum DESC LIMIT 1;`, paramArgs);

    const { rows: mostDealsDay } = await client.query(`SELECT COUNT(id) as daily_count FROM applications WHERE 1=1 ${agentFilter} GROUP BY DATE(submission_date) ORDER BY daily_count DESC LIMIT 1;`, paramArgs);
    const { rows: mostDealsWeek } = await client.query(`SELECT COUNT(id) as weekly_count FROM applications WHERE 1=1 ${agentFilter} GROUP BY DATE_TRUNC('week', submission_date) ORDER BY weekly_count DESC LIMIT 1;`, paramArgs);
    const { rows: mostDealsMonth } = await client.query(`SELECT COUNT(id) as monthly_count FROM applications WHERE 1=1 ${agentFilter} GROUP BY DATE_TRUNC('month', submission_date) ORDER BY monthly_count DESC LIMIT 1;`, paramArgs);

    // Earned Commissions Block (Mirrors the exact "Written Pipeline" definition for inclusion, mapped precisely to exact commission values instead of 85% shim)
    const { rows: comps } = await client.query(`
        SELECT COALESCE(SUM(pc.agent_commission_amount), 0) as agent_comm,
               COALESCE(SUM(pc.agency_gross_commission), 0) as agency_gross,
               COALESCE(SUM(pc.agency_net_override_spread), 0) as agency_override
        FROM applications a
        JOIN policies p ON a.id = p.application_id
        JOIN policy_commissions pc ON p.id = pc.policy_id
        WHERE 1=1 AND pc.comp_status = 'CALCULATED'
        ${agentFilter.replace('agent_id', 'a.agent_id')} 
        ${getDateFilter('a.submission_date')} 
        AND (a.payment_timing = 'PAID_TODAY' OR a.scheduled_draft_date <= NOW());
    `, paramArgs);

    return {
        leads_count: parseInt(leads[0].count, 10),
        written_deal_count: parseInt(written[0].apps_count, 10),
        written_premium: parseFloat(written[0].premium),
        placed_deal_count: parseInt(placed[0].policy_count, 10),
        placed_premium: parseFloat(placed[0].premium),
        paid_commission: parseFloat(comms[0].paid),
        post_dated_premium: parseFloat(postDated[0].premium),
        estimated_earnings: parseFloat(comps[0].agent_comm), // Kept for backward compat safely mapped to real payout
        total_agent_commission: parseFloat(comps[0].agent_comm), // Exact definitive tracking column
        total_agency_gross: parseFloat(comps[0].agency_gross),
        total_agency_override: parseFloat(comps[0].agency_override),
        policies_in_force: parseInt(pif[0].pif_count, 10),
        largest_single_premium: parseFloat(largestPremium[0]?.max_prem || 0),
        best_day_premium: parseFloat(bestDay[0]?.daily_sum || 0),
        best_week_premium: parseFloat(bestWeek[0]?.weekly_sum || 0),
        best_month_premium: parseFloat(bestMonth[0]?.monthly_sum || 0),
        most_deals_day: parseInt(mostDealsDay[0]?.daily_count || 0, 10),
        most_deals_week: parseInt(mostDealsWeek[0]?.weekly_count || 0, 10),
        most_deals_month: parseInt(mostDealsMonth[0]?.monthly_count || 0, 10)
    };
}

export async function fetchPremiumByCarrier(client: PoolClient, filters: DashboardQueryFilters, scopedAgentId?: string): Promise<Record<string, number>> {
     const paramArgs: any[] = [];
     let clause = `WHERE 1=1 `;
     let pIdx = 1;
     if (scopedAgentId) { clause += `AND agent_id = $${pIdx++} `; paramArgs.push(scopedAgentId); }
     if (filters.dateFrom) { clause += `AND submission_date >= $${pIdx++} `; paramArgs.push(filters.dateFrom); }
     if (filters.dateTo) { clause += `AND submission_date < $${pIdx++} `; paramArgs.push(filters.dateTo); }

     const { rows } = await client.query(`SELECT carrier_id, SUM(annual_premium) as total FROM applications ${clause} GROUP BY carrier_id;`, paramArgs);
     return rows.reduce((acc, row) => ({ ...acc, [row.carrier_id]: parseFloat(row.total) }), {});
}

export async function fetchPremiumByAgent(client: PoolClient, filters: DashboardQueryFilters) {
     const paramArgs: any[] = [];
     let clause = `WHERE 1=1 AND (a.payment_timing = 'PAID_TODAY' OR a.scheduled_draft_date <= NOW()) `;
     let pIdx = 1;
     if (filters.dateFrom) { clause += `AND a.submission_date >= $${pIdx++} `; paramArgs.push(filters.dateFrom); }
     if (filters.dateTo) { clause += `AND a.submission_date < $${pIdx++} `; paramArgs.push(filters.dateTo); }

     const { rows } = await client.query(`
        SELECT a.agent_id, u.first_name, u.last_name, SUM(a.annual_premium) as total 
        FROM applications a
        JOIN users u ON a.agent_id = u.id
        ${clause} 
        GROUP BY a.agent_id, u.first_name, u.last_name
        ORDER BY total DESC;
     `, paramArgs);
     
     return rows.map(r => ({
         agent_id: r.agent_id,
         agent_name: `${r.first_name} ${r.last_name}`,
         total: parseFloat(r.total)
     }));
}
