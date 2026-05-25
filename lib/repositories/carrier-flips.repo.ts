import { PoolClient } from 'pg';
import { pool } from '@/lib/db/pool';

export type DateBasis = 'APPLICATION_SUBMITTED' | 'POLICY_WRITTEN' | 'COMMISSION_SETTLED';
export type Period = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'ALL_TIME';

export interface CarrierFlipFilters {
    period?: Period;
    dateBasis?: DateBasis;
    previousCarrier?: string;
    newCarrier?: string;
    agentId?: string;
    productType?: string;
    policyStatus?: string;
    commissionStatus?: string;
}

export interface CarrierFlipDealGrainRow {
    application_id: string;
    application_created_at: string;
    previous_carrier_name: string;
    new_carrier_name: string;
    application_carrier_name: string;
    policy_carrier_name: string | null;
    is_multi_carrier_anomaly: boolean;
    
    agent_name: string | null;
    product_type: string | null;
    
    application_status: string;
    policy_status: string;
    commission_status: string;
    
    annual_premium: number;
    placed_annual_premium: number;
    est_agent_commission: number;
    est_agency_gross: number;
    est_net_margin: number;
    paid_commission: number;
    is_chargeback: boolean;
}

export interface CarrierFlipGroupRow {
    group_key: string;
    group_key_2?: string;
    
    application_count: number;
    policy_count: number;
    placement_rate: number;
    
    written_premium: number;
    placed_premium: number;
    avg_written_premium: number;
    avg_placed_premium: number;
    median_written_premium: number;
    median_placed_premium: number;
    largest_premium: number;
    smallest_premium: number;
    
    est_agency_gross: number;
    est_agent_commission: number;
    est_net_margin: number;
    avg_net_margin: number;
    margin_pct: number;
    
    paid_commission: number;
    chargeback_count: number;
    chargeback_rate: number;
}

export interface CarrierFlipReport {
    rows: CarrierFlipDealGrainRow[];
    by_previous: CarrierFlipGroupRow[];
    by_new: CarrierFlipGroupRow[];
    by_pair: CarrierFlipGroupRow[];
    totals: {
        applications: number;
        policies_placed: number;
        placement_rate: number;
        written_premium: number;
        placed_premium: number;
        avg_premium: number;
        median_premium: number;
        est_agency_gross: number;
        est_agent_commission: number;
        est_net_margin: number;
        paid_commission: number;
        chargeback_count: number;
    };
}

function buildDateClause(dateBasis: DateBasis, period: Period): string {
    if (period === 'ALL_TIME') return '';

    const ps =
        period === 'DAY'   ? `CURRENT_DATE` :
        period === 'WEEK'  ? `date_trunc('week', CURRENT_DATE)` :
        period === 'MONTH' ? `date_trunc('month', CURRENT_DATE)` :
                             `date_trunc('year', CURRENT_DATE)`;

    if (dateBasis === 'APPLICATION_SUBMITTED') {
        return `AND a.created_at >= ${ps}`;
    } else if (dateBasis === 'POLICY_WRITTEN') {
        return `AND EXISTS (SELECT 1 FROM policies p_dt WHERE p_dt.application_id = a.id AND p_dt.created_at >= ${ps})`;
    } else if (dateBasis === 'COMMISSION_SETTLED') {
        return `AND EXISTS (
            SELECT 1 FROM policies p_dt 
            JOIN policy_commissions pc_dt ON pc_dt.policy_id = p_dt.id 
            WHERE p_dt.application_id = a.id 
              AND pc_dt.commission_status = 'PAID'
              AND pc_dt.carrier_statement_date IS NOT NULL
              AND pc_dt.carrier_statement_date >= ${ps}
        )`;
    }
    return '';
}

export async function getCarrierFlipAnalytics(filters: CarrierFlipFilters): Promise<CarrierFlipReport> {
    const values: any[] = [];
    let idx = 1;

    const dateBasis = filters.dateBasis || 'APPLICATION_SUBMITTED';
    const period = filters.period || 'ALL_TIME';
    const dateClause = buildDateClause(dateBasis, period);

    const prevCarrierClause = filters.previousCarrier
        ? (() => { values.push(`%${filters.previousCarrier}%`); return `AND COALESCE(pc.name, 'Unknown') ILIKE $${idx++}`; })()
        : '';

    const newCarrierClause = filters.newCarrier
        // Will apply this at the deal_grain CTE layer since new carrier identity involves policies
        ? (() => { values.push(`%${filters.newCarrier}%`); return `AND resolved_carrier_name ILIKE $${idx++}`; })()
        : '';
        
    const agentClause = filters.agentId && filters.agentId !== 'all'
        ? (() => { values.push(filters.agentId); return `AND c.assigned_agent_id = $${idx++}`; })()
        : '';

    const productClause = filters.productType && filters.productType !== 'all'
        ? (() => { values.push(filters.productType); return `AND a.product_type = $${idx++}`; })()
        : '';
        
    const policyStatusClause = filters.policyStatus && filters.policyStatus !== 'all'
        ? (() => { values.push(filters.policyStatus); return `AND policy_status::text = $${idx++}`; })()
        : '';
        
    const commStatusClause = filters.commissionStatus && filters.commissionStatus !== 'all'
        ? (() => { values.push(filters.commissionStatus); return `AND commission_status::text = $${idx++}`; })()
        : '';

    const sql = `
        WITH
        -- ① Base application grain (Sold business only)
        app_base AS (
            SELECT
                a.id                                                            AS application_id,
                a.created_at                                                    AS application_created_at,
                a.status                                                        AS application_status,
                a.product_type,
                a.carrier_id                                                    AS app_carrier_id,
                COALESCE(c_app.name, 'Unknown Carrier')                         AS application_carrier_name,
                COALESCE(a.annual_premium, 0)                                   AS annual_premium,
                COALESCE(pc.name, 'Unknown')                                    AS previous_carrier_name,
                c.assigned_agent_id
            FROM applications a
            JOIN clients c ON a.client_id = c.id
            LEFT JOIN carriers pc ON a.previous_carrier_id = pc.id
            LEFT JOIN carriers c_app ON c_app.id = a.carrier_id
            WHERE a.status = 'ISSUED'
              ${dateClause}
              ${prevCarrierClause}
              ${agentClause}
              ${productClause}
              AND EXISTS (SELECT 1 FROM policies p_req WHERE p_req.application_id = a.id)
        ),

        -- ② Policy aggregates + strict 'New Carrier' resolution per user spec
        policy_agg AS (
            SELECT
                p.application_id,
                COUNT(p.id)                     AS policy_count,
                SUM(COALESCE(p.annual_premium, 0)) AS placed_annual_premium,
                -- Carrier resolution logic
                COUNT(DISTINCT p.carrier_id)    AS distinct_policy_carriers,
                (ARRAY_AGG(c_pol.name ORDER BY p.created_at DESC))[1] AS policy_carrier_name,
                
                -- Single representative status
                (ARRAY_AGG(p.status ORDER BY
                    CASE p.status::text
                        WHEN 'IN_FORCE'                  THEN 8
                        WHEN 'PENDING_OPS_VERIFICATION'  THEN 6
                        WHEN 'LAPSED'                    THEN 4
                        WHEN 'CANCELLED'                 THEN 3
                        WHEN 'DECLINED'                  THEN 1
                        ELSE 0
                    END DESC
                ))[1]                           AS policy_status
            FROM policies p
            LEFT JOIN carriers c_pol ON c_pol.id = p.carrier_id
            WHERE p.application_id IN (SELECT application_id FROM app_base)
            GROUP BY p.application_id
        ),

        -- ③ Commission aggregates per application
        commission_agg AS (
            SELECT
                p.application_id,
                SUM(pc.agent_commission_amount)                                 AS est_agent_commission,
                SUM(pc.agency_gross_commission)                                 AS est_agency_gross,
                SUM(pc.agency_net_override_spread)                              AS est_net_margin,
                SUM(
                    CASE WHEN pc.commission_status::text = 'PAID'
                    THEN COALESCE(pc.paid_commission, 0) ELSE 0 END
                )                                                               AS paid_commission,
                (ARRAY_AGG(pc.commission_status ORDER BY
                    CASE pc.commission_status::text
                        WHEN 'PAID'        THEN 5
                        WHEN 'CHARGEBACK'  THEN 4
                        WHEN 'POST_DATED'  THEN 3
                        WHEN 'PENDING'     THEN 2
                        ELSE 1
                    END DESC
                ))[1]                                                           AS commission_status,
                BOOL_OR(pc.commission_status::text = 'CHARGEBACK')              AS has_chargeback
            FROM policies p
            JOIN policy_commissions pc ON pc.policy_id = p.id
            WHERE p.application_id IN (SELECT application_id FROM app_base)
            GROUP BY p.application_id
        ),

        -- ④ Deal Detail Master Merge
        deal_master AS (
            SELECT
                ab.application_id,
                ab.application_created_at,
                ab.previous_carrier_name,
                ab.application_carrier_name,
                pa.policy_carrier_name,
                -- Resolution Rule Execution
                CASE 
                    WHEN pa.distinct_policy_carriers > 1 THEN 'Multi-Policy Carrier Anomaly'
                    WHEN pa.policy_carrier_name IS NOT NULL THEN pa.policy_carrier_name
                    ELSE ab.application_carrier_name
                END AS resolved_carrier_name,
                (pa.distinct_policy_carriers > 1) AS is_multi_carrier_anomaly,
                
                ab.application_status,
                ab.product_type,
                ab.annual_premium::numeric,
                COALESCE(pa.placed_annual_premium, 0)::numeric           AS placed_annual_premium,
                COALESCE(pa.policy_count, 0)::int                        AS policy_count,
                COALESCE(pa.policy_status::text, 'NO_POLICY')            AS policy_status,
                COALESCE(ca.commission_status::text, 'NO_COMMISSION')    AS commission_status,
                COALESCE(ca.est_agent_commission, 0)::numeric            AS est_agent_commission,
                COALESCE(ca.est_agency_gross, 0)::numeric                AS est_agency_gross,
                COALESCE(ca.est_net_margin, 0)::numeric                  AS est_net_margin,
                COALESCE(ca.paid_commission, 0)::numeric                 AS paid_commission,
                COALESCE(ca.has_chargeback, false)                       AS is_chargeback,
                u.first_name || ' ' || u.last_name                       AS agent_name
            FROM app_base ab
            LEFT JOIN policy_agg pa       ON pa.application_id       = ab.application_id
            LEFT JOIN commission_agg ca   ON ca.application_id       = ab.application_id
            LEFT JOIN users u             ON u.id                    = ab.assigned_agent_id
        ),
        
        -- Apply the post-resolution filters (New Carrier & Status strings)
        deal_grain AS (
            SELECT * FROM deal_master
            WHERE 1=1
            ${newCarrierClause}
            ${policyStatusClause}
            ${commStatusClause}
            -- Optional: Exclude multi-carrier anomalies completely from dashboard if user config dictates, 
            -- but user request said "exclude from grouped metrics or explicitly split...".
            -- We explicitly split them by rendering 'Multi-Policy Carrier Anomaly' as their resolved_carrier_name
        ),

        -- ⑤ Global Totals
        totals_agg AS (
            SELECT
                COUNT(*)                                                         AS applications,
                SUM(policy_count)                                                AS policies_placed,
                ROUND(COUNT(*) FILTER (WHERE policy_status::text = 'IN_FORCE')::numeric / NULLIF(COUNT(*)::numeric, 0) * 100)::int AS placement_rate,
                SUM(annual_premium)                                              AS written_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY annual_premium), 0) AS median_premium,
                COALESCE(SUM(annual_premium) / NULLIF(COUNT(*), 0), 0)           AS avg_premium,
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                            AS chargeback_count
            FROM deal_grain
        ),

        -- ⑥ By-Previous Carrier
        by_prev_agg AS (
            SELECT
                previous_carrier_name                                            AS group_key,
                NULL::text                                                       AS group_key_2,
                COUNT(*)                                                         AS application_count,
                SUM(policy_count)                                                AS policy_count,
                ROUND(COUNT(*) FILTER (WHERE policy_status::text = 'IN_FORCE')::numeric / NULLIF(COUNT(*)::numeric, 0) * 100)::int AS placement_rate,
                
                -- Quality & Volume
                SUM(annual_premium)                                              AS written_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                COALESCE(SUM(annual_premium) / NULLIF(COUNT(*), 0), 0)           AS avg_written_premium,
                COALESCE(SUM(placed_annual_premium) / NULLIF(COUNT(*) FILTER (WHERE policy_status != 'NO_POLICY'), 0), 0) AS avg_placed_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY annual_premium), 0) AS median_written_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY placed_annual_premium), 0) AS median_placed_premium,
                COALESCE(MAX(annual_premium), 0)                                 AS largest_premium,
                COALESCE(MIN(annual_premium), 0)                                 AS smallest_premium,
                
                -- Economics
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                COALESCE(SUM(est_net_margin) / NULLIF(COUNT(*), 0), 0)           AS avg_net_margin,
                ROUND(SUM(est_net_margin) / NULLIF(SUM(annual_premium), 0) * 100, 2) AS margin_pct,
                
                -- Life Cycle
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                            AS chargeback_count,
                ROUND(COUNT(*) FILTER (WHERE is_chargeback)::numeric / NULLIF(COUNT(*) FILTER (WHERE policy_status != 'NO_POLICY'), 0) * 100, 2) AS chargeback_rate
                
            FROM deal_grain
            WHERE is_multi_carrier_anomaly = false
            GROUP BY previous_carrier_name
            ORDER BY COUNT(*) DESC
        ),

        -- ⑦ By-New Carrier
        by_new_agg AS (
            SELECT
                resolved_carrier_name                                            AS group_key,
                NULL::text                                                       AS group_key_2,
                COUNT(*)                                                         AS application_count,
                SUM(policy_count)                                                AS policy_count,
                ROUND(COUNT(*) FILTER (WHERE policy_status::text = 'IN_FORCE')::numeric / NULLIF(COUNT(*)::numeric, 0) * 100)::int AS placement_rate,
                
                SUM(annual_premium)                                              AS written_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                COALESCE(SUM(annual_premium) / NULLIF(COUNT(*), 0), 0)           AS avg_written_premium,
                COALESCE(SUM(placed_annual_premium) / NULLIF(COUNT(*) FILTER (WHERE policy_status != 'NO_POLICY'), 0), 0) AS avg_placed_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY annual_premium), 0) AS median_written_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY placed_annual_premium), 0) AS median_placed_premium,
                COALESCE(MAX(annual_premium), 0)                                 AS largest_premium,
                COALESCE(MIN(annual_premium), 0)                                 AS smallest_premium,
                
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                COALESCE(SUM(est_net_margin) / NULLIF(COUNT(*), 0), 0)           AS avg_net_margin,
                ROUND(SUM(est_net_margin) / NULLIF(SUM(annual_premium), 0) * 100, 2) AS margin_pct,
                
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                            AS chargeback_count,
                ROUND(COUNT(*) FILTER (WHERE is_chargeback)::numeric / NULLIF(COUNT(*) FILTER (WHERE policy_status != 'NO_POLICY'), 0) * 100, 2) AS chargeback_rate
                
            FROM deal_grain
            WHERE is_multi_carrier_anomaly = false
            GROUP BY resolved_carrier_name
            ORDER BY COUNT(*) DESC
        ),

        -- ⑧ By-Pair (Previous -> New)
        by_pair_agg AS (
            SELECT
                previous_carrier_name                                            AS group_key,
                resolved_carrier_name                                            AS group_key_2,
                COUNT(*)                                                         AS application_count,
                SUM(policy_count)                                                AS policy_count,
                ROUND(COUNT(*) FILTER (WHERE policy_status::text = 'IN_FORCE')::numeric / NULLIF(COUNT(*)::numeric, 0) * 100)::int AS placement_rate,
                
                SUM(annual_premium)                                              AS written_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                COALESCE(SUM(annual_premium) / NULLIF(COUNT(*), 0), 0)           AS avg_written_premium,
                COALESCE(SUM(placed_annual_premium) / NULLIF(COUNT(*) FILTER (WHERE policy_status != 'NO_POLICY'), 0), 0) AS avg_placed_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY annual_premium), 0) AS median_written_premium,
                COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY placed_annual_premium), 0) AS median_placed_premium,
                COALESCE(MAX(annual_premium), 0)                                 AS largest_premium,
                COALESCE(MIN(annual_premium), 0)                                 AS smallest_premium,
                
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                COALESCE(SUM(est_net_margin) / NULLIF(COUNT(*), 0), 0)           AS avg_net_margin,
                ROUND(SUM(est_net_margin) / NULLIF(SUM(annual_premium), 0) * 100, 2) AS margin_pct,
                
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                            AS chargeback_count,
                ROUND(COUNT(*) FILTER (WHERE is_chargeback)::numeric / NULLIF(COUNT(*) FILTER (WHERE policy_status != 'NO_POLICY'), 0) * 100, 2) AS chargeback_rate
                
            FROM deal_grain
            WHERE is_multi_carrier_anomaly = false
            GROUP BY previous_carrier_name, resolved_carrier_name
            ORDER BY COUNT(*) DESC
        )

        SELECT 
            (SELECT json_agg(row_to_json(dg)) FROM deal_grain dg) AS rows,
            (SELECT json_agg(row_to_json(bp)) FROM by_prev_agg bp) AS by_previous,
            (SELECT json_agg(row_to_json(bn)) FROM by_new_agg bn) AS by_new,
            (SELECT json_agg(row_to_json(bpr)) FROM by_pair_agg bpr) AS by_pair,
            (SELECT row_to_json(t) FROM totals_agg t) AS totals
    `;

    try {
        const { rows } = await pool.query(sql, values);
        const data = rows[0];

        return {
            rows: data.rows || [],
            by_previous: data.by_previous || [],
            by_new: data.by_new || [],
            by_pair: data.by_pair || [],
            totals: data.totals || {
                applications: 0,
                policies_placed: 0,
                placement_rate: 0,
                written_premium: 0,
                placed_premium: 0,
                avg_premium: 0,
                median_premium: 0,
                est_agency_gross: 0,
                est_agent_commission: 0,
                est_net_margin: 0,
                paid_commission: 0,
                chargeback_count: 0
            }
        };
    } catch (e) {
        console.error("Error creating carrier flip analytics payload:", e);
        throw e;
    }
}
