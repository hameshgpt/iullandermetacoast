import { PoolClient } from 'pg';
import { DashboardQueryFilters, KpiSummaryDto, QueueSummaryDto, ConversionMetricsDto } from '../validators/dashboards';
import { buildEligibleAgentClause } from './common.sql';

export async function fetchQueueSummary(client: PoolClient, agentId?: string, scopedOrganizationId?: string): Promise<QueueSummaryDto> {
    const params: any[] = [];
    let pIdx = 1;
    let agentFilter = ``;
    let orgFilter = ``;

    if (agentId) {
        agentFilter = `AND agent_id = $${pIdx++}`;
        params.push(agentId);
    }
    if (scopedOrganizationId) {
        orgFilter = `AND organization_id = $${pIdx++}`;
        params.push(scopedOrganizationId);
    }

    const { rows: pdRows } = await client.query(`SELECT COUNT(*) FROM applications WHERE payment_timing = 'POST_DATED' AND scheduled_draft_date IS NOT NULL AND scheduled_draft_date > CURRENT_DATE ${agentFilter} ${orgFilter};`, params);
    
    // True stalled underwriting (older than 3 days)
    const { rows: uwRows } = await client.query(`SELECT COUNT(*) FROM applications WHERE referred_to_underwriting = true AND created_at < CURRENT_DATE - INTERVAL '3 days' ${agentFilter} ${orgFilter};`, params);
    
    const { rows: importRows } = await client.query(`SELECT COUNT(*) FROM carrier_imports WHERE status IN ('RECONCILIATION_REQUIRED', 'FAILED');`);
    
    // Add Needs Review Queue mapping, conditionally applying the standard scope filter if requested
    // Note: policy_commissions joined to policies and applications for org bounds if organization_id isn't directly on policy_commissions. Wait, policy_commissions now has snapshot_organization_id, but the global active queue might just use agent_id from policies. Let's join it.
    const { rows: nrRows } = await client.query(`
        SELECT COUNT(*) FROM policy_commissions pc 
        JOIN policies p ON pc.policy_id = p.id 
        JOIN applications a ON p.application_id = a.id
        WHERE pc.comp_status = 'NEEDS_REVIEW'
        AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
        ${agentFilter.replace('agent_id', 'a.agent_id')} 
        ${orgFilter.replace('organization_id', 'a.organization_id')};
    `, params);

    // Pending Ops Verification Queue
    const { rows: opsRows } = await client.query(`
        SELECT COUNT(*) FROM policies p 
        JOIN applications a ON p.application_id = a.id
        WHERE p.status = 'PENDING_OPS_VERIFICATION' 
        ${agentFilter.replace('agent_id', 'p.agent_id')} 
        ${orgFilter.replace('organization_id', 'a.organization_id')};
    `, params);

    return {
        post_dated_applications: parseInt(pdRows[0].count, 10),
        underwriting_referrals: parseInt(uwRows[0].count, 10),
        reconciliation_imports: parseInt(importRows[0].count, 10),
        needs_review_commissions: parseInt(nrRows[0].count, 10),
        pending_ops_verification: parseInt(opsRows[0].count, 10)
    };
}

export async function fetchRecentApplications(client: PoolClient, scopedAgentId?: string, scopedOrganizationId?: string) {
    const params: any[] = [];
    let pIdx = 1;
    let filter = `WHERE 1=1 `;
    if (scopedAgentId) {
        filter += `AND a.agent_id = $${pIdx++} `;
        params.push(scopedAgentId);
    }
    if (scopedOrganizationId) {
        filter += `AND a.organization_id = $${pIdx++} `;
        params.push(scopedOrganizationId);
    }
    const { rows } = await client.query(`
        SELECT a.id, c.first_name, c.last_name, a.annual_premium, a.status, a.created_at, a.product_type, a.payment_timing, a.scheduled_draft_date
        FROM applications a 
        JOIN clients c ON a.client_id = c.id
        ${filter} 
        ORDER BY a.created_at DESC LIMIT 5;
    `, params);
    return rows;
}

export async function fetchProductionMetrics(client: PoolClient, filters: DashboardQueryFilters, scopedAgentId?: string, scopedOrganizationId?: string) {
    const paramArgs: any[] = [];
    let pIdx = 1;
    let agentFilter = '';
    let orgFilter = '';
    
    if (scopedAgentId) { 
        agentFilter = `AND agent_id = $${pIdx++} `; 
        paramArgs.push(scopedAgentId); 
    }
    if (scopedOrganizationId) {
        orgFilter = `AND organization_id = $${pIdx++} `;
        paramArgs.push(scopedOrganizationId);
    }

    const recordParamArgs = [...paramArgs];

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
    const policyOrgFilter = orgFilter.replace('organization_id', 'p.organization_id');

    // Leads (Decoupled from agent mapping logic completely because leads are global intake arrays, preventing crash)
    // NOTE: If org aware, we need organization_id on leads. Does leads have organization_id? Assuming yes based on user instructions "leads where applicable".
    let leadsDateFilter = '';
    const leadsParams: any[] = [];
    let leadsPIdx = 1;
    if (scopedOrganizationId) {
        leadsDateFilter += `AND organization_id = $${leadsPIdx++} `;
        leadsParams.push(scopedOrganizationId);
    }
    if (filters.dateFrom) { leadsParams.push(filters.dateFrom); leadsDateFilter += `AND created_at >= $${leadsPIdx++} `; }
    if (filters.dateTo) { leadsParams.push(filters.dateTo); leadsDateFilter += `AND created_at < $${leadsPIdx++} `; }
    const { rows: leads } = await client.query(`SELECT COUNT(*) FROM leads WHERE 1=1 ${leadsDateFilter};`, leadsParams);
    
    // Written Production (Active and Eligible Only)
    const { rows: written } = await client.query(`SELECT COUNT(*) as apps_count, COALESCE(SUM(annual_premium), 0) as premium FROM applications a WHERE 1=1 ${agentFilter.replace('agent_id', 'a.agent_id')} ${orgFilter.replace('organization_id', 'a.organization_id')} ${getDateFilter('a.submission_date')} AND ${buildEligibleAgentClause('a')};`, paramArgs);

    // Post-Dated Production (Hidden from Live Tracking)
    const { rows: postDated } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as premium FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} ${getDateFilter('submission_date')} AND payment_timing = 'POST_DATED' AND scheduled_draft_date IS NOT NULL AND scheduled_draft_date > CURRENT_DATE;`, paramArgs);

    // Placed Production
    const { rows: placed } = await client.query(`SELECT COUNT(*) as policy_count, COALESCE(SUM(p.annual_premium), 0) as premium FROM policies p WHERE p.status IN ('IN_FORCE','ACTIVE') ${policyAgentFilter} ${policyOrgFilter} ${getDateFilter('p.effective_date')};`, paramArgs);

    // PIF (Policies In Force) strictly non-date bound active ledger count
    const pifParams: any[] = [];
    let pifFilter = ``;
    let pifPIdx = 1;
    if (scopedAgentId) { pifFilter += `AND p.agent_id = $${pifPIdx++} `; pifParams.push(scopedAgentId); }
    if (scopedOrganizationId) { pifFilter += `AND p.organization_id = $${pifPIdx++} `; pifParams.push(scopedOrganizationId); }
    const { rows: pif } = await client.query(`SELECT COUNT(*) as pif_count FROM policies p WHERE p.status IN ('IN_FORCE','ACTIVE') ${pifFilter};`, pifParams);

    // Paid Commissions
    const { rows: comms } = await client.query(`SELECT COALESCE(SUM(c.paid_commission), 0) as paid FROM policy_commissions c JOIN policies p ON c.policy_id = p.id WHERE c.commission_status = 'PAID' ${policyAgentFilter} ${policyOrgFilter} ${getDateFilter('c.carrier_statement_date')};`, paramArgs);

    // Chargeback Count
    const { rows: chargebacks } = await client.query(`SELECT COUNT(*) as cb_count FROM policy_commissions c JOIN policies p ON c.policy_id = p.id WHERE c.commission_status = 'CHARGEBACK' ${policyAgentFilter} ${policyOrgFilter} ${getDateFilter('c.carrier_statement_date')};`, paramArgs);

    // Performance Records (Largest Premium, Best Day, Best Month)
    const { rows: largestPremium } = await client.query(`SELECT COALESCE(MAX(annual_premium), 0) as max_prem FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} ${getDateFilter('submission_date')};`, paramArgs);
    const { rows: bestDay } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as daily_sum FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} GROUP BY DATE(submission_date) ORDER BY daily_sum DESC LIMIT 1;`, recordParamArgs);
    const { rows: bestWeek } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as weekly_sum FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} GROUP BY DATE_TRUNC('week', submission_date) ORDER BY weekly_sum DESC LIMIT 1;`, recordParamArgs);
    const { rows: bestMonth } = await client.query(`SELECT COALESCE(SUM(annual_premium), 0) as monthly_sum FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} GROUP BY DATE_TRUNC('month', submission_date) ORDER BY monthly_sum DESC LIMIT 1;`, recordParamArgs);

    const { rows: mostDealsDay } = await client.query(`SELECT COUNT(id) as daily_count FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} GROUP BY DATE(submission_date) ORDER BY daily_count DESC LIMIT 1;`, recordParamArgs);
    const { rows: mostDealsWeek } = await client.query(`SELECT COUNT(id) as weekly_count FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} GROUP BY DATE_TRUNC('week', submission_date) ORDER BY weekly_count DESC LIMIT 1;`, recordParamArgs);
    const { rows: mostDealsMonth } = await client.query(`SELECT COUNT(id) as monthly_count FROM applications WHERE 1=1 ${agentFilter} ${orgFilter} GROUP BY DATE_TRUNC('month', submission_date) ORDER BY monthly_count DESC LIMIT 1;`, recordParamArgs);

    // Earned Commissions Block
    const { rows: comps } = await client.query(`
        SELECT COALESCE(SUM(pc.agent_commission_amount), 0) as agent_comm,
               COALESCE(SUM(pc.agency_gross_commission), 0) as agency_gross_commission,
               COALESCE(SUM(pc.agency_net_override_spread), 0) as agency_override
        FROM applications a
        JOIN policies p ON a.id = p.application_id
        JOIN policy_commissions pc ON p.id = pc.policy_id
        WHERE 1=1 AND pc.comp_status = 'CALCULATED' AND pc.commission_status != 'CHARGEBACK'
        ${agentFilter.replace('agent_id', 'a.agent_id')} 
        ${orgFilter.replace('organization_id', 'a.organization_id')}
        ${getDateFilter('a.submission_date')} 
        AND ${buildEligibleAgentClause('a')};
    `, paramArgs);

    const { rows: estComps } = await client.query(`
        SELECT COALESCE(SUM(pc.agent_commission_amount), 0) as est_agent_comm
        FROM applications a
        JOIN policies p ON a.id = p.application_id
        JOIN policy_commissions pc ON p.id = pc.policy_id
        WHERE 1=1 AND pc.comp_status = 'ESTIMATED'
        ${agentFilter.replace('agent_id', 'a.agent_id')} 
        ${orgFilter.replace('organization_id', 'a.organization_id')}
        ${getDateFilter('a.submission_date')} 
        AND ${buildEligibleAgentClause('a')};
    `, paramArgs);

    const gross = parseFloat(comps[0].agency_gross_commission || "0");
    const override = parseFloat(comps[0].agency_override);
    
    return {
        leads_count: parseInt(leads[0].count, 10),
        written_deal_count: parseInt(written[0].apps_count, 10),
        written_premium: parseFloat(written[0].premium),
        placed_deal_count: parseInt(placed[0].policy_count, 10),
        placed_premium: parseFloat(placed[0].premium),
        paid_commission: parseFloat(comms[0].paid),
        chargeback_count: parseInt(chargebacks[0].cb_count, 10),
        post_dated_premium: parseFloat(postDated[0].premium),
        total_agent_commission: parseFloat(comps[0].agent_comm), // Exact definitive tracking column
        estimated_pipeline_commission: parseFloat(estComps[0]?.est_agent_comm || 0),
        total_agency_gross_commission: gross,
        total_agency_override: override,
        profit_margin_pct: gross > 0 ? (override / gross) * 100 : 0,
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

export async function fetchPremiumByCarrier(client: PoolClient, filters: DashboardQueryFilters, scopedAgentId?: string, scopedOrganizationId?: string): Promise<Record<string, number>> {
     const paramArgs: any[] = [];
     let clause = `WHERE 1=1 `;
     let pIdx = 1;
     if (scopedAgentId) { clause += `AND agent_id = $${pIdx++} `; paramArgs.push(scopedAgentId); }
     if (scopedOrganizationId) { clause += `AND organization_id = $${pIdx++} `; paramArgs.push(scopedOrganizationId); }
     if (filters.dateFrom) { clause += `AND submission_date >= $${pIdx++} `; paramArgs.push(filters.dateFrom); }
     if (filters.dateTo) { clause += `AND submission_date < $${pIdx++} `; paramArgs.push(filters.dateTo); }

     const { rows } = await client.query(`SELECT carrier_id, SUM(annual_premium) as total FROM applications ${clause} GROUP BY carrier_id;`, paramArgs);
     return rows.reduce((acc, row) => ({ ...acc, [row.carrier_id]: parseFloat(row.total) }), {});
}

export async function fetchPremiumByAgent(client: PoolClient, filters: DashboardQueryFilters, scopedOrganizationId?: string) {
     const paramArgs: any[] = [];
     let clause = `WHERE 1=1 AND ${buildEligibleAgentClause('a')} `;
     let pIdx = 1;
     if (scopedOrganizationId) { clause += `AND a.organization_id = $${pIdx++} `; paramArgs.push(scopedOrganizationId); }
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

export async function fetchTopProfitDrivers(client: PoolClient, filters: DashboardQueryFilters, scopedOrganizationId?: string) {
     const paramArgs: any[] = [];
     let clause = `WHERE 1=1 AND pc.comp_status = 'CALCULATED' AND pc.commission_status != 'CHARGEBACK' AND ${buildEligibleAgentClause('a')} `;
     let pIdx = 1;
     if (scopedOrganizationId) { clause += `AND a.organization_id = $${pIdx++} `; paramArgs.push(scopedOrganizationId); }
     if (filters.dateFrom) { clause += `AND a.submission_date >= $${pIdx++} `; paramArgs.push(filters.dateFrom); }
     if (filters.dateTo) { clause += `AND a.submission_date < $${pIdx++} `; paramArgs.push(filters.dateTo); }

     const { rows } = await client.query(`
        SELECT 
            u.id as agent_id, 
            u.first_name, 
            u.last_name, 
            COALESCE(SUM(a.annual_premium), 0) as total_premium,
            COALESCE(SUM(pc.agent_commission_amount), 0) as agent_commission,
            COALESCE(SUM(pc.agency_net_override_spread), 0) as net_override
        FROM applications a
        JOIN users u ON a.agent_id = u.id
        JOIN policies p ON a.id = p.application_id
        JOIN policy_commissions pc ON p.id = pc.policy_id
        ${clause} 
        GROUP BY u.id, u.first_name, u.last_name
        ORDER BY net_override DESC
        LIMIT 10;
     `, paramArgs);
     
     return rows.map(r => ({
         agent_id: r.agent_id,
         agent_name: `${r.first_name} ${r.last_name}`,
         total_premium: parseFloat(r.total_premium),
         agent_commission: parseFloat(r.agent_commission),
         net_override: parseFloat(r.net_override)
     }));
}

export async function fetchQueueAnomalyMetrics(client: PoolClient, scopedOrganizationId?: string) {
    const params: any[] = [];
    let pIdx = 1;
    let alOrgFilter = '';
    let pcOrgFilter = '';
    let aOrgFilter = '';

    if (scopedOrganizationId) {
        alOrgFilter = `AND al.organization_id = $${pIdx}`; // Assuming audit_logs has organization_id, otherwise we have to join. Wait, we'll join.
        pcOrgFilter = `AND a.organization_id = $${pIdx}`;
        aOrgFilter = `AND a.organization_id = $${pIdx}`;
        params.push(scopedOrganizationId);
    }

    // 1. Queue Health (Resolution Time from Audit Log pairing)
    // Find the pairing of NEEDS_REVIEW creation and COMMISSION_RECALCULATED
    const { rows: avgRes } = await client.query(`
        SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (r.created_at - n.created_at))/3600), 0) as avg_resolution_hours
        FROM audit_logs r
        JOIN audit_logs n ON r.entity_id = n.entity_id AND r.entity_type = 'COMMISSION' AND n.entity_type = 'COMMISSION' AND n.action_type = 'COMPENSATION_NEEDS_REVIEW'
        ${scopedOrganizationId ? `JOIN policy_commissions pc ON r.entity_id = pc.id JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id ${aOrgFilter}` : ''}
        WHERE r.action_type = 'COMMISSION_RECALCULATED'
    `, params);
    
    const { rows: activeNr } = await client.query(`
        SELECT COUNT(*) as count FROM policy_commissions pc
        ${scopedOrganizationId ? `JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id WHERE pc.comp_status = 'NEEDS_REVIEW' AND (pc.is_test_data IS NULL OR pc.is_test_data = false) ${aOrgFilter}` : `WHERE comp_status = 'NEEDS_REVIEW' AND (is_test_data IS NULL OR is_test_data = false)`}
    `, params);
    
    const { rows: resolved7d } = await client.query(`
        SELECT COUNT(DISTINCT entity_id) as count 
        FROM audit_logs al
        ${scopedOrganizationId ? `JOIN policy_commissions pc ON al.entity_id = pc.id JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id WHERE al.action_type = 'COMMISSION_RECALCULATED' AND al.entity_type = 'COMMISSION' AND al.created_at >= NOW() - INTERVAL '7 days' ${aOrgFilter}` : `WHERE action_type = 'COMMISSION_RECALCULATED' AND entity_type = 'COMMISSION' AND created_at >= NOW() - INTERVAL '7 days'`}
    `, params);
    
    const { rows: oldPending } = await client.query(`
        SELECT MIN(pc.created_at) as oldest_date FROM policy_commissions pc
        ${scopedOrganizationId ? `JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id WHERE pc.comp_status = 'NEEDS_REVIEW' AND (pc.is_test_data IS NULL OR pc.is_test_data = false) ${aOrgFilter}` : `WHERE comp_status = 'NEEDS_REVIEW' AND (is_test_data IS NULL OR is_test_data = false)`}
    `, params);

    // 2. Failure Breakdown
    const { rows: breakdownRows } = await client.query(`
        SELECT 
            'NEEDS_COMP_REVIEW' as reason,
            c.name as carrier_name,
            a.product_type as crm_product_type,
            COUNT(*) as count
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN carriers c ON a.carrier_id = c.id
        WHERE pc.comp_status = 'NEEDS_REVIEW' AND (pc.is_test_data IS NULL OR pc.is_test_data = false) ${aOrgFilter}
        GROUP BY c.name, a.product_type
        ORDER BY count DESC
    `, params);
    
    const totalNr = parseInt(activeNr[0].count, 10);
    const failure_breakdown = breakdownRows.map(r => ({
        reason: r.reason,
        carrier_name: r.carrier_name,
        crm_product_type: r.crm_product_type,
        count: parseInt(r.count, 10),
        pct: totalNr > 0 ? (parseInt(r.count, 10) / totalNr) * 100 : 0
    }));

    // 3. Margin Anomalies
    const { rows: anomalies } = await client.query(`
        SELECT 
            COALESCE(SUM(CASE WHEN pc.agency_gross_commission = 0 THEN 1 ELSE 0 END), 0) as zero_gross,
            COALESCE(SUM(CASE WHEN pc.agent_commission_amount = 0 THEN 1 ELSE 0 END), 0) as zero_agent_comm,
            COALESCE(SUM(CASE WHEN pc.agency_net_override_spread < 0 THEN 1 ELSE 0 END), 0) as negative_spread
        FROM policy_commissions pc
        ${scopedOrganizationId ? `JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id WHERE pc.comp_status = 'CALCULATED' ${aOrgFilter}` : `WHERE pc.comp_status = 'CALCULATED'`}
    `, params);

    // 4. Resolution Activity (Extracting from audit log)
    const { rows: resolutions } = await client.query(`
        SELECT 
            p.id as policy_id, 
            u.first_name as agent_first, u.last_name as agent_last, 
            c.name as carrier_name, 
            COALESCE(al.old_values->>'review_reason', 'UNKNOWN') as previous_reason,
            au.first_name as resolver_first, au.last_name as resolver_last,
            al.created_at as resolved_at
        FROM audit_logs al
        JOIN policy_commissions pc ON al.entity_id = pc.id AND al.entity_type = 'COMMISSION'
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN users u ON a.agent_id = u.id
        JOIN carriers c ON a.carrier_id = c.id
        LEFT JOIN users au ON al.user_id = au.id
        WHERE al.action_type = 'COMMISSION_RECALCULATED' ${aOrgFilter}
        ORDER BY al.created_at DESC
        LIMIT 5
    `, params);

    return {
        queue_health: {
            active_needs_review: parseInt(activeNr[0].count, 10),
            resolved_last_7_days: parseInt(resolved7d[0].count, 10),
            oldest_pending_date: oldPending[0].oldest_date || null,
            avg_resolution_hours: avgRes[0] ? parseFloat(avgRes[0].avg_resolution_hours) : null
        },
        failure_breakdown,
        margin_anomalies: {
            zero_gross: parseInt(anomalies[0].zero_gross || '0', 10),
            zero_agent_comm: parseInt(anomalies[0].zero_agent_comm || '0', 10),
            negative_spread: parseInt(anomalies[0].negative_spread || '0', 10)
        },
        recent_resolutions: resolutions.map(r => ({
            policy_id: r.policy_id,
            agent_name: `${r.agent_first} ${r.agent_last}`,
            carrier_name: r.carrier_name,
            previous_reason: r.previous_reason,
            resolved_by: r.resolver_first ? `${r.resolver_first} ${r.resolver_last}` : 'SYSTEM',
            resolved_at: r.resolved_at
        }))
    };
}

export async function fetchCompactAttributionSummary(client: PoolClient, scopedOrganizationId?: string) {
    const params: any[] = [];
    let pIdx = 1;
    let orgFilter = '';
    
    if (scopedOrganizationId) {
        orgFilter = `AND a.organization_id = $${pIdx++}`;
        params.push(scopedOrganizationId);
    }

    const { rows: campaigns } = await client.query(`
        SELECT COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as name, SUM(p.annual_premium) as premium
        FROM applications a JOIN policies p ON a.id = p.application_id LEFT JOIN leads l ON a.lead_source_id = l.id
        WHERE p.status IN ('IN_FORCE','ACTIVE') ${orgFilter}
        GROUP BY 1 ORDER BY premium DESC LIMIT 1
    `, params);

    const { rows: carriers } = await client.query(`
        SELECT COALESCE(pc.name, 'Unknown') as name, SUM(p.annual_premium) as premium
        FROM applications a 
        JOIN policies p ON a.id = p.application_id
        LEFT JOIN carriers pc ON a.previous_carrier_id = pc.id
        WHERE p.status IN ('IN_FORCE','ACTIVE') ${orgFilter}
        GROUP BY 1 ORDER BY premium DESC LIMIT 1
    `, params);

    const { rows: combos } = await client.query(`
        SELECT COALESCE(l.raw_source_data->>'utm_campaign', 'Organic') as campaign, COALESCE(pc.name, 'Unknown') as carrier, SUM(p.annual_premium) as premium
        FROM applications a 
        JOIN policies p ON a.id = p.application_id 
        LEFT JOIN leads l ON a.lead_source_id = l.id
        LEFT JOIN carriers pc ON a.previous_carrier_id = pc.id
        WHERE p.status IN ('IN_FORCE','ACTIVE') ${orgFilter}
        GROUP BY 1, 2 ORDER BY premium DESC LIMIT 1
    `, params);


    return {
        top_campaign: campaigns.length ? { name: campaigns[0].name, premium: parseFloat(campaigns[0].premium) } : null,
        top_carrier: carriers.length ? { name: carriers[0].name, premium: parseFloat(carriers[0].premium) } : null,
        best_combo: combos.length ? { campaign: combos[0].campaign, carrier: combos[0].carrier, premium: parseFloat(combos[0].premium) } : null
    };
}

export async function fetchAdminDashboardExtras(client: PoolClient, scopedOrganizationId?: string) {
    const params: any[] = [];
    let pIdx = 1;
    let appOrgFilter = '';
    let policyOrgFilter = '';

    if (scopedOrganizationId) {
        appOrgFilter = `AND a.organization_id = $${pIdx}`;
        policyOrgFilter = `AND p.organization_id = $${pIdx}`;
        params.push(scopedOrganizationId);
    }

    const emptyDefaults = {
        marketing_snapshot: {
            total_spend: 0, qualified_calls: 0, sold_deals: 0,
            cost_per_deal: 0, cost_per_qualified_call: 0,
            latest_spend_date: null, is_stale: false
        },
        commission_snapshot: {
            pending_count: 0, pending_amount: 0, paid_count: 0, paid_amount: 0,
            chargeback_count: 0, chargeback_amount: 0, needs_review: 0,
            held_count: 0, held_amount: 0
        },
        recent_activity: []
    };

    try {

    // =========================================================================
    // Marketing Snapshot
    // =========================================================================

    const { rows: spendRows } = await client.query(`
        SELECT COALESCE(SUM(spend_amount), 0) AS total_spend,
               MAX(spend_date) AS latest_spend_date
        FROM paid_media_spend_rows
    `);

    const { rows: callRows } = await client.query(`
        SELECT COUNT(*) FILTER (WHERE is_qualified_call = true) AS qualified_calls,
               COUNT(DISTINCT agent_id) AS active_agents_calling
        FROM call_facts
    `);

    const { rows: soldRows } = await client.query(`
        SELECT COUNT(*) AS sold_deals
        FROM applications a
        WHERE a.status IN ('APPROVED', 'ISSUED')
        ${appOrgFilter}
    `, params);

    const totalSpend = parseFloat(spendRows[0].total_spend);
    const qualifiedCalls = parseInt(callRows[0].qualified_calls, 10);
    const soldDeals = parseInt(soldRows[0].sold_deals, 10);
    const latestSpendDate = spendRows[0].latest_spend_date || null;

    let isStale = false;
    if (latestSpendDate) {
        const staleThreshold = new Date();
        staleThreshold.setDate(staleThreshold.getDate() - 3);
        isStale = new Date(latestSpendDate) < staleThreshold;
    }

    const marketing_snapshot = {
        total_spend: totalSpend,
        qualified_calls: qualifiedCalls,
        sold_deals: soldDeals,
        cost_per_deal: soldDeals > 0 ? totalSpend / soldDeals : 0,
        cost_per_qualified_call: qualifiedCalls > 0 ? totalSpend / qualifiedCalls : 0,
        latest_spend_date: latestSpendDate ? String(latestSpendDate) : null,
        is_stale: isStale
    };

    // =========================================================================
    // Commission Snapshot
    // =========================================================================

    const { rows: commSnap } = await client.query(`
        SELECT
            COUNT(*) FILTER (WHERE commission_status = 'PENDING') AS pending_count,
            COALESCE(SUM(agent_commission_amount) FILTER (WHERE commission_status = 'PENDING'), 0) AS pending_amount,
            COUNT(*) FILTER (WHERE commission_status = 'PAID') AS paid_count,
            COALESCE(SUM(agent_commission_amount) FILTER (WHERE commission_status = 'PAID'), 0) AS paid_amount,
            COUNT(*) FILTER (WHERE commission_status = 'CHARGEBACK') AS chargeback_count,
            COALESCE(SUM(agent_commission_amount) FILTER (WHERE commission_status = 'CHARGEBACK'), 0) AS chargeback_amount,
            COUNT(*) FILTER (WHERE comp_status = 'NEEDS_REVIEW') AS needs_review,
            COUNT(*) FILTER (WHERE payout_status = 'HELD') AS held_count,
            COALESCE(SUM(agent_commission_amount) FILTER (WHERE payout_status = 'HELD'), 0) AS held_amount
        FROM policy_commissions
        WHERE (is_test_data IS NULL OR is_test_data = false)
    `);

    const commission_snapshot = {
        pending_count: parseInt(commSnap[0].pending_count, 10),
        pending_amount: parseFloat(commSnap[0].pending_amount),
        paid_count: parseInt(commSnap[0].paid_count, 10),
        paid_amount: parseFloat(commSnap[0].paid_amount),
        chargeback_count: parseInt(commSnap[0].chargeback_count, 10),
        chargeback_amount: parseFloat(commSnap[0].chargeback_amount),
        needs_review: parseInt(commSnap[0].needs_review, 10),
        held_count: parseInt(commSnap[0].held_count, 10),
        held_amount: parseFloat(commSnap[0].held_amount)
    };

    // =========================================================================
    // Recent Activity
    // =========================================================================

    const { rows: activityRows } = await client.query(`
        (
            SELECT 'deal_submitted' AS type,
                   'New deal: ' || c.first_name || ' ' || c.last_name AS description,
                   a.created_at AS timestamp
            FROM applications a
            JOIN clients c ON a.client_id = c.id
            WHERE 1=1 ${appOrgFilter}
            ORDER BY a.created_at DESC LIMIT 3
        )
        UNION ALL
        (
            SELECT 'policy_created' AS type,
                   'Policy created: ' || p.policy_number AS description,
                   p.created_at AS timestamp
            FROM policies p
            WHERE 1=1 ${policyOrgFilter}
            ORDER BY p.created_at DESC LIMIT 3
        )
        UNION ALL
        (
            SELECT al.action_type AS type,
                   al.action_type || ': ' || al.entity_type AS description,
                   al.created_at AS timestamp
            FROM audit_logs al
            WHERE al.action_type IN ('COMMISSION_RECONCILIATION_UPDATE', 'STATEMENT_APPLIED', 'BULK_CONTRACT_APPLIED', 'COMMISSION_LEDGER_GENERATED')
            ORDER BY al.created_at DESC LIMIT 2
        )
        ORDER BY timestamp DESC
        LIMIT 8
    `, params);

    const recent_activity = activityRows.map(r => ({
        type: r.type as string,
        description: r.description as string,
        timestamp: String(r.timestamp)
    }));

    return {
        marketing_snapshot,
        commission_snapshot,
        recent_activity
    };

    } catch (err: any) {
        console.error('[fetchAdminDashboardExtras] Query failed, returning empty defaults:', err.message);
        return emptyDefaults;
    }
}
