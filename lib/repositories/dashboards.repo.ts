import { PoolClient } from 'pg';
import { DashboardQueryFilters, KpiSummaryDto, QueueSummaryDto } from '../validators/dashboards';

export async function fetchQueueSummary(client: PoolClient, agentId?: string): Promise<QueueSummaryDto> {
    const agentFilter = agentId ? `AND agent_id = $1` : ``;
    const params = agentId ? [agentId] : [];

    const { rows: leadRows } = await client.query(`SELECT COUNT(*) FROM leads WHERE status = 'NEW' AND assigned_agent_id ${agentId ? '= $1' : 'IS NOT NULL'};`, params);
    const { rows: pdRows } = await client.query(`SELECT COUNT(*) FROM applications WHERE scheduled_draft_date > NOW() ${agentFilter};`, params);
    const { rows: uwRows } = await client.query(`SELECT COUNT(*) FROM applications WHERE referred_to_underwriting = true ${agentFilter};`, params);
    const { rows: importRows } = await client.query(`SELECT COUNT(*) FROM carrier_imports WHERE status = 'RECONCILIATION_REQUIRED';`); // System global inherently

    return {
        pending_leads: parseInt(leadRows[0].count, 10),
        post_dated_applications: parseInt(pdRows[0].count, 10),
        underwriting_referrals: parseInt(uwRows[0].count, 10),
        reconciliation_imports: parseInt(importRows[0].count, 10)
    };
}

// KPI Core Aggregator: Maps Written/Placed dynamically over parameters.
export async function fetchKpiSummary(client: PoolClient, filters: DashboardQueryFilters, scopedAgentId?: string): Promise<KpiSummaryDto> {
    const paramArgs: any[] = [];
    let clause = `WHERE 1=1 `;
    let pIdx = 1;

    if (scopedAgentId) { clause += `AND agent_id = $${pIdx++} `; paramArgs.push(scopedAgentId); }
    if (filters.dateFrom) { clause += `AND created_at >= $${pIdx++} `; paramArgs.push(filters.dateFrom); }
    if (filters.dateTo) { clause += `AND created_at < $${pIdx++} `; paramArgs.push(filters.dateTo); }

    const { rows: leadRows } = await client.query(`SELECT COUNT(*) FROM leads ${clause.replace('agent_id', 'assigned_agent_id')};`, paramArgs);
    const { rows: appRows } = await client.query(`SELECT COUNT(*), COALESCE(SUM(annual_premium), 0) AS total_premium FROM applications ${clause};`, paramArgs);
    const { rows: placedRows } = await client.query(`SELECT COALESCE(SUM(a.annual_premium), 0) AS total_placed FROM policies p JOIN applications a ON p.application_id = a.id WHERE p.status = 'IN_FORCE' ${clause.replace('created_at', 'p.created_at').replace('agent_id', 'p.agent_id')};`, paramArgs);
    const { rows: policyRows } = await client.query(`SELECT COALESCE(SUM(c.paid_commission), 0) AS paid_comm FROM policy_commissions c JOIN policies p ON c.policy_id = p.id ${clause.replace('created_at', 'p.created_at').replace('agent_id', 'p.agent_id')};`, paramArgs);

    return {
        total_leads: parseInt(leadRows[0].count, 10),
        total_applications: parseInt(appRows[0].count, 10),
        total_written_premium: parseFloat(appRows[0].total_premium),
        total_placed_premium: parseFloat(placedRows[0].total_placed),
        total_paid_commission: parseFloat(policyRows[0].paid_comm)
    };
}

// Groupings
export async function fetchPremiumByCarrier(client: PoolClient, filters: DashboardQueryFilters, scopedAgentId?: string): Promise<Record<string, number>> {
     const { rows } = await client.query(`SELECT carrier_id, SUM(annual_premium) as total FROM applications GROUP BY carrier_id;`);
     return rows.reduce((acc, row) => ({ ...acc, [row.carrier_id]: parseFloat(row.total) }), {});
}

export async function fetchPremiumByAgent(client: PoolClient): Promise<Record<string, number>> {
     const { rows } = await client.query(`SELECT agent_id, SUM(annual_premium) as total FROM applications GROUP BY agent_id;`);
     return rows.reduce((acc, row) => ({ ...acc, [row.agent_id]: parseFloat(row.total) }), {});
}
