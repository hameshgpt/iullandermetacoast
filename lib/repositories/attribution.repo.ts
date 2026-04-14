import { PoolClient } from 'pg';

export interface AttributionFilters {
    period?: 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'ALL_TIME';
    dateBasis?: 'LEAD_CREATED' | 'APPLICATION_SUBMITTED' | 'POLICY_WRITTEN' | 'COMMISSION_SETTLED';
    campaign?: string;
    previousCarrier?: string;
}

export async function fetchAttributionPerformanceReport(client: PoolClient, filters: AttributionFilters) {
    const values: any[] = [];
    let idx = 1;

    let dateClause = ``;
    if (filters.period && filters.period !== 'ALL_TIME') {
        let periodSql = '';
        if (filters.period === 'DAY') periodSql = `CURRENT_DATE`;
        if (filters.period === 'WEEK') periodSql = `date_trunc('week', CURRENT_DATE)`;
        if (filters.period === 'MONTH') periodSql = `date_trunc('month', CURRENT_DATE)`;
        if (filters.period === 'YEAR') periodSql = `date_trunc('year', CURRENT_DATE)`;

        if (filters.dateBasis === 'APPLICATION_SUBMITTED') {
            dateClause = `AND EXISTS (SELECT 1 FROM applications a JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id AND a.created_at >= ${periodSql})`;
        } else if (filters.dateBasis === 'POLICY_WRITTEN') {
            dateClause = `AND EXISTS (SELECT 1 FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id AND p.created_at >= ${periodSql})`;
        } else if (filters.dateBasis === 'COMMISSION_SETTLED') {
            dateClause = `AND EXISTS (SELECT 1 FROM policy_commissions pc JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id AND COALESCE(pc.carrier_statement_date, pc.created_at::date) >= ${periodSql})`;
        } else {
            // Default to LEAD_CREATED
            dateClause = `AND l.created_at >= ${periodSql}`;
        }
    }

    let globalFilterClause = '';
    if (filters.campaign) {
        globalFilterClause += `AND COALESCE(lc.campaign, 'Organic') ILIKE $${idx++} `;
        values.push(`%${filters.campaign}%`);
    }
    if (filters.previousCarrier) {
        globalFilterClause += `AND COALESCE(lc.previous_carrier, 'New / Unknown') ILIKE $${idx++} `;
        values.push(`%${filters.previousCarrier}%`);
    }

    const query = `
        WITH lead_cohort AS (
            SELECT 
                l.id AS lead_id,
                COALESCE(l.utm_campaign, 'Organic') AS campaign,
                (
                    SELECT a.existing_carrier_name 
                    FROM applications a 
                    JOIN clients c ON a.client_id = c.id 
                    WHERE c.source_lead_id = l.id 
                    ORDER BY a.created_at ASC LIMIT 1
                ) AS previous_carrier,
                l.created_at AS lead_date,
                CASE WHEN l.status IN ('IN_CONVERSATION', 'QUOTED', 'REVIEW_COMPLETED', 'CLOSED') OR l.disposition IS NOT NULL THEN 1 ELSE 0 END as is_contacted,
                CASE WHEN l.status IN ('QUOTED', 'REVIEW_COMPLETED', 'CLOSED') THEN 1 ELSE 0 END as is_appointed
            FROM leads l
            WHERE 1=1 ${dateClause}
        ),
        app_aggregates AS (
            SELECT 
                c.source_lead_id AS lead_id,
                COUNT(DISTINCT a.id) as total_quotes
            FROM applications a
            JOIN clients c ON a.client_id = c.id
            GROUP BY c.source_lead_id
        ),
        policy_aggregates AS (
            SELECT 
                c.source_lead_id AS lead_id,
                COUNT(DISTINCT p.id) as sold_count,
                COUNT(DISTINCT CASE WHEN p.status = 'IN_FORCE' THEN p.id END) as placed_count,
                SUM(p.annual_premium) as written_premium,
                SUM(CASE WHEN p.status = 'IN_FORCE' THEN p.annual_premium ELSE 0 END) as placed_premium
            FROM policies p
            JOIN applications a ON p.application_id = a.id
            JOIN clients c ON a.client_id = c.id
            GROUP BY c.source_lead_id
        ),
        commission_aggregates AS (
            SELECT 
                c.source_lead_id AS lead_id,
                SUM(pc.agent_commission_amount) as est_agent_commission,
                SUM(pc.agency_gross_commission) as est_gross_commission,
                SUM(pc.agency_net_override_spread) as est_net_margin,
                SUM(pc.paid_commission) as paid_commission,
                COUNT(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN 1 END) as chargeback_count
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            JOIN clients c ON a.client_id = c.id
            GROUP BY c.source_lead_id
        )
        SELECT 
            COALESCE(lc.campaign, 'Organic') AS campaign,
            COALESCE(lc.previous_carrier, 'New / Unknown') AS previous_carrier,
            COUNT(lc.lead_id) AS leads_count,
            SUM(lc.is_contacted) AS contact_count,
            SUM(lc.is_appointed) AS appointment_count,
            COALESCE(SUM(aa.total_quotes), 0) AS quotes_count,
            COALESCE(SUM(pa.sold_count), 0) AS policies_sold,
            COALESCE(SUM(pa.placed_count), 0) AS policies_placed,
            COALESCE(SUM(pa.written_premium), 0) AS written_premium,
            COALESCE(SUM(pa.placed_premium), 0) AS placed_premium,
            COALESCE(SUM(ca.est_agent_commission), 0) AS est_agent_commission,
            COALESCE(SUM(ca.est_gross_commission), 0) AS est_gross_commission,
            COALESCE(SUM(ca.est_net_margin), 0) AS est_net_margin,
            COALESCE(SUM(ca.paid_commission), 0) AS paid_commission,
            COALESCE(SUM(ca.chargeback_count), 0) AS chargeback_count
        FROM lead_cohort lc
        LEFT JOIN app_aggregates aa ON lc.lead_id = aa.lead_id
        LEFT JOIN policy_aggregates pa ON lc.lead_id = pa.lead_id
        LEFT JOIN commission_aggregates ca ON lc.lead_id = ca.lead_id
        WHERE 1=1 ${globalFilterClause}
        GROUP BY 1, 2
        ORDER BY placed_premium DESC, written_premium DESC;
    `;

    const { rows } = await client.query(query, values);
    return rows;
}
