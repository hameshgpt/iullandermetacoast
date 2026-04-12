import { PoolClient } from 'pg';
import { RevenueQueryFilters, RevenueIntelligenceDto } from '../validators/revenue';
import { buildEligibleAgentClause } from './common.sql';

/**
 * Shared revenue condition enforcing that we are only looking at valid math 
 * and using the business date hierarchy for temporal boundaries.
 */
function getRevBaseCondition(filters: RevenueQueryFilters, paramArgs: any[]) {
    let pIdx = paramArgs.length + 1;
    let base = `pc.comp_status = 'CALCULATED' AND pc.commission_status != 'CHARGEBACK' AND ${buildEligibleAgentClause('a')} `;

    // The core Business Date hierarchy
    const dateCol = `COALESCE(p.effective_date, a.submission_date, pc.created_at)`;

    if (filters.dateFrom) {
        base += `AND ${dateCol} >= $${pIdx++} `;
        paramArgs.push(filters.dateFrom);
    }
    if (filters.dateTo) {
        base += `AND ${dateCol} <= $${pIdx++} `;
        paramArgs.push(filters.dateTo);
    }

    return base;
}

export async function fetchRevenueIntelligence(client: PoolClient, filters: RevenueQueryFilters): Promise<RevenueIntelligenceDto> {
    const paramArgs: any[] = [];
    const baseCondition = getRevBaseCondition(filters, paramArgs);

    // 1. KPIs
    const kpiQ = `
        SELECT 
            COALESCE(SUM(pc.agency_gross_commission), 0) as gross,
            COALESCE(SUM(pc.agent_commission_amount), 0) as agent_comm,
            COALESCE(SUM(pc.agency_net_override_spread), 0) as net_override
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        WHERE ${baseCondition}
    `;
    const { rows: kpiRows } = await client.query(kpiQ, paramArgs);
    const kpi = kpiRows[0];
    const totalGross = parseFloat(kpi.gross);
    const totalOverride = parseFloat(kpi.net_override);
    const totalAgentComm = parseFloat(kpi.agent_comm);
    const marginPct = totalGross > 0 ? (totalOverride / totalGross) * 100 : 0;

    // 2. Trend (Month over Month)
    // For trends, we deliberately ignore the UI date filter (filters.dateFrom/To) and instead
    // explicitly slice the *current* calendar month vs the *prior* calendar month.
    const trendQ = `
        WITH rev_base AS (
            SELECT 
                pc.agency_gross_commission as gross,
                pc.agency_net_override_spread as override,
                COALESCE(p.effective_date, a.submission_date, pc.created_at) as b_date
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status != 'CHARGEBACK' AND ${buildEligibleAgentClause('a')}
        ),
        current_m AS (
            SELECT 
                COALESCE(SUM(gross), 0) as cg,
                COALESCE(SUM(override), 0) as co
            FROM rev_base
            WHERE b_date >= DATE_TRUNC('month', CURRENT_DATE)
              AND b_date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'
        ),
        prior_m AS (
            SELECT 
                COALESCE(SUM(gross), 0) as pg,
                COALESCE(SUM(override), 0) as po
            FROM rev_base
            WHERE b_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 month'
              AND b_date < DATE_TRUNC('month', CURRENT_DATE)
        )
        SELECT * FROM current_m, prior_m
    `;
    const { rows: trendRows } = await client.query(trendQ);
    const t = trendRows[0];
    const cg = parseFloat(t.cg); const co = parseFloat(t.co);
    const pg = parseFloat(t.pg); const po = parseFloat(t.po);
    const cm_margin = cg > 0 ? (co / cg) * 100 : 0;
    const pm_margin = pg > 0 ? (po / pg) * 100 : 0;

    // 3. Carrier Table
    const carrierQ = `
        SELECT 
            c.id, c.name, 
            COALESCE(SUM(p.annual_premium), 0) as premium,
            COALESCE(SUM(pc.agency_gross_commission), 0) as gross,
            COALESCE(SUM(pc.agency_net_override_spread), 0) as override
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN carriers c ON a.carrier_id = c.id
        WHERE ${baseCondition}
        GROUP BY c.id, c.name
        ORDER BY override DESC
    `;
    const { rows: carriers } = await client.query(carrierQ, paramArgs);

    // 4. Product Table
    const productQ = `
        SELECT 
            a.product_type,
            COALESCE(SUM(p.annual_premium), 0) as premium,
            COALESCE(SUM(pc.agent_commission_amount), 0) as agent_comm,
            COALESCE(SUM(pc.agency_net_override_spread), 0) as override,
            COALESCE(SUM(pc.agency_gross_commission), 0) as gross
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        WHERE ${baseCondition}
        GROUP BY a.product_type
        ORDER BY override DESC
    `;
    const { rows: products } = await client.query(productQ, paramArgs);

    // 5. Agent Table
    const agentQ = `
        SELECT 
            u.id, u.first_name, u.last_name,
            COALESCE(SUM(p.annual_premium), 0) as premium,
            COALESCE(SUM(pc.agent_commission_amount), 0) as agent_comm,
            COALESCE(SUM(pc.agency_net_override_spread), 0) as override,
            COALESCE(SUM(pc.agency_gross_commission), 0) as gross
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN users u ON a.agent_id = u.id
        WHERE ${baseCondition}
        GROUP BY u.id, u.first_name, u.last_name
        ORDER BY override DESC
    `;
    const { rows: agents } = await client.query(agentQ, paramArgs);

    return {
        kpis: {
            total_agency_gross_commission: totalGross,
            total_agent_commission: totalAgentComm,
            total_net_override: totalOverride,
            profit_margin_pct: marginPct
        },
        trend: {
            current_month_gross: cg,
            current_month_override: co,
            current_month_margin_pct: cm_margin,
            prior_month_gross: pg,
            prior_month_override: po,
            prior_month_margin_pct: pm_margin,
            delta_gross: cg - pg,
            delta_override: co - po,
            delta_margin: cm_margin - pm_margin
        },
        carriers: carriers.map(c => {
            const g = parseFloat(c.gross);
            const o = parseFloat(c.override);
            return {
                carrier_id: c.id,
                carrier_name: c.name,
                premium: parseFloat(c.premium),
                agency_gross_commission: g,
                net_override: o,
                margin_pct: g > 0 ? (o / g) * 100 : 0
            };
        }),
        products: products.map(p => {
            const g = parseFloat(p.gross);
            const o = parseFloat(p.override);
            return {
                crm_product_type: p.product_type,
                premium: parseFloat(p.premium),
                agent_commission: parseFloat(p.agent_comm),
                net_override: o,
                margin_pct: g > 0 ? (o / g) * 100 : 0
            };
        }),
        agents: agents.map(ag => {
            const g = parseFloat(ag.gross);
            const o = parseFloat(ag.override);
            return {
                agent_id: ag.id,
                agent_name: `${ag.first_name} ${ag.last_name}`,
                premium: parseFloat(ag.premium),
                agent_commission: parseFloat(ag.agent_comm),
                net_override: o,
                margin_pct: g > 0 ? (o / g) * 100 : 0
            };
        })
    };
}
