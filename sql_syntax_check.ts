import { pool } from './lib/db/pool';

async function run() {
    const client = await pool.connect();
    try {
        console.log("Checking syntax...");
        await client.query(`
        WITH
        app_base AS (
            SELECT
                a.id                                                            AS application_id,
                a.created_at                                                    AS application_created_at,
                a.status                                                        AS application_status,
                a.product_type,
                a.carrier_id,
                a.term_years,
                a.product_variant,
                COALESCE(a.annual_premium, 0)                                   AS annual_premium,
                COALESCE(a.existing_carrier_name, 'New / Unknown')              AS previous_carrier_name,
                a.assigned_agent_id,
                a.client_id,
                COALESCE(l_direct.id, l_indirect.id)                            AS lead_id,
                COALESCE(l_direct.created_at, l_indirect.created_at)            AS lead_created_at,
                COALESCE(l_direct.raw_source_data->>'utm_source', l_indirect.raw_source_data->>'utm_source', 'Direct') AS utm_source,
                COALESCE(l_direct.raw_source_data->>'utm_medium', l_indirect.raw_source_data->>'utm_medium') AS utm_medium,
                COALESCE(l_direct.raw_source_data->>'utm_campaign', l_indirect.raw_source_data->>'utm_campaign', 'Organic') AS utm_campaign,
                COALESCE(l_direct.raw_source_data->>'utm_content', l_indirect.raw_source_data->>'utm_content') AS utm_content,
                COALESCE(l_direct.raw_source_data->>'utm_adset', l_indirect.raw_source_data->>'utm_adset') AS utm_adset,
                COALESCE(l_direct.raw_source_data->>'utm_ad', l_indirect.raw_source_data->>'utm_ad') AS utm_ad,
                COALESCE(l_direct.raw_source_data->>'fbclid', l_indirect.raw_source_data->>'fbclid') AS fbclid
            FROM applications a
            JOIN clients c ON a.client_id = c.id
            LEFT JOIN leads l_direct ON l_direct.id = a.lead_source_id
            LEFT JOIN leads l_indirect ON l_indirect.id = c.source_lead_id
            WHERE 1=1
              AND EXISTS (SELECT 1 FROM policies p_req WHERE p_req.application_id = a.id)
        ),
        policy_agg AS (
            SELECT
                p.application_id,
                COUNT(p.id)                     AS policy_count,
                SUM(COALESCE(p.annual_premium, 0)) AS placed_annual_premium,
                (ARRAY_AGG(p.status ORDER BY
                    CASE p.status
                        WHEN 'IN_FORCE'                  THEN 8
                        WHEN 'PENDING_OPS_VERIFICATION'  THEN 6
                        WHEN 'LAPSED'                    THEN 4
                        WHEN 'CANCELLED'                 THEN 3
                        WHEN 'CHARGEBACK'                THEN 2
                        WHEN 'DECLINED'                  THEN 1
                        ELSE 0
                    END DESC
                ))[1]                           AS policy_status
            FROM policies p
            WHERE p.application_id IN (SELECT application_id FROM app_base)
            GROUP BY p.application_id
        ),
        commission_agg AS (
            SELECT
                p.application_id,
                SUM(pc.agent_commission_amount)                                 AS est_agent_commission,
                SUM(pc.agency_gross_commission)                                 AS est_agency_gross,
                SUM(pc.agency_net_override_spread)                              AS est_net_margin,
                SUM(
                    CASE WHEN pc.commission_status = 'PAID'
                    THEN COALESCE(pc.paid_commission, 0) ELSE 0 END
                )                                                               AS paid_commission,
                (ARRAY_AGG(pc.commission_status ORDER BY
                    CASE pc.commission_status
                        WHEN 'PAID'        THEN 5
                        WHEN 'CHARGEBACK'  THEN 4
                        WHEN 'POST_DATED'  THEN 3
                        WHEN 'PENDING'     THEN 2
                        ELSE 1
                    END DESC
                ))[1]                                                           AS commission_status,
                BOOL_OR(pc.commission_status = 'CHARGEBACK')                    AS has_chargeback
            FROM policies p
            JOIN policy_commissions pc ON pc.policy_id = p.id
            WHERE p.application_id IN (SELECT application_id FROM app_base)
            GROUP BY p.application_id
        ),
        deal_grain AS (
            SELECT
                ab.application_id,
                ab.application_created_at,
                ab.lead_created_at,
                ab.utm_source,
                ab.utm_medium,
                ab.utm_campaign,
                ab.utm_content,
                ab.utm_adset,
                ab.utm_ad,
                ab.fbclid,
                ab.previous_carrier_name,
                ab.application_status,
                ab.product_type,
                ab.carrier_id,
                ab.term_years,
                ab.product_variant,
                ab.annual_premium::numeric,
                COALESCE(pa.placed_annual_premium, 0)::numeric           AS placed_annual_premium,
                COALESCE(pa.policy_count, 0)::int                        AS policy_count,
                COALESCE(pa.policy_status, 'NO_POLICY')                  AS policy_status,
                COALESCE(ca.commission_status, 'NO_COMMISSION')          AS commission_status,
                COALESCE(ca.est_agent_commission, 0)::numeric            AS est_agent_commission,
                COALESCE(ca.est_agency_gross, 0)::numeric                AS est_agency_gross,
                COALESCE(ca.est_net_margin, 0)::numeric                  AS est_net_margin,
                COALESCE(ca.paid_commission, 0)::numeric                 AS paid_commission,
                COALESCE(ca.has_chargeback, false)                       AS is_chargeback,
                u.first_name || ' ' || u.last_name                       AS agent_name,
                u.role                                                    AS agent_role
            FROM app_base ab
            LEFT JOIN policy_agg pa       ON pa.application_id       = ab.application_id
            LEFT JOIN commission_agg ca   ON ca.application_id       = ab.application_id
            LEFT JOIN users u             ON u.id                    = ab.assigned_agent_id
        ),
        totals_agg AS (
            SELECT
                COUNT(*)                                                         AS applications,
                SUM(policy_count)                                                AS policies_placed,
                ROUND(
                    COUNT(*) FILTER (WHERE policy_status = 'IN_FORCE')::numeric
                    / NULLIF(COUNT(*)::numeric, 0) * 100
                )::int                                                           AS placement_rate,
                SUM(annual_premium)                                              AS annual_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                            AS chargeback_count
            FROM deal_grain
        )
        SELECT * FROM totals_agg;
        `);
        console.log("Success!");
    } catch (e: any) {
        console.error("SQL Error =>", e.message);
    } finally {
        client.release();
        pool.end();
    }
}
run();
