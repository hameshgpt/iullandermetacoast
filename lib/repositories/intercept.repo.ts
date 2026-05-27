import { PoolClient } from 'pg';

export type DateBasis = 'APPLICATION_SUBMITTED' | 'POLICY_WRITTEN' | 'COMMISSION_SETTLED' | 'LEAD_CREATED';
export type Period = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'ALL_TIME';

export interface InterceptFilters {
    period?: Period;
    dateBasis?: DateBasis;
    campaign?: string;
    previousCarrier?: string;
    agentId?: string;
    productType?: string;
}

// ──────────────────────────────────────────────────────────────
// OUTPUT TYPES
// ──────────────────────────────────────────────────────────────
export interface DealGrainRow {
    application_id: string;
    application_created_at: string;
    lead_created_at: string | null;

    utm_source: string;
    utm_medium: string | null;
    utm_campaign: string;
    utm_content: string | null;
    utm_adset: string | null;
    utm_ad: string | null;
    fbclid: string | null;

    previous_carrier_name: string;

    agent_name: string | null;
    agent_role: string | null;

    product_type: string | null;
    carrier_id: string | null;
    term_years: number | null;
    product_variant: string | null;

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

export interface InterceptGroupRow {
    group_key: string;
    group_key_2?: string;
    application_count: number;
    policy_count: number;
    placement_rate: number;
    annual_premium: number;
    placed_premium: number;
    est_agency_gross: number;
    est_agent_commission: number;
    est_net_margin: number;
    paid_commission: number;
    chargeback_count: number;
}

export interface InterceptReport {
    rows: DealGrainRow[];
    by_carrier: InterceptGroupRow[];
    by_campaign: InterceptGroupRow[];
    by_carrier_campaign: InterceptGroupRow[];
    totals: {
        applications: number;
        policies_placed: number;
        placement_rate: number;
        annual_premium: number;
        placed_premium: number;
        est_agency_gross: number;
        est_agent_commission: number;
        est_net_margin: number;
        paid_commission: number;
        chargeback_count: number;
    };
}

// ──────────────────────────────────────────────────────────────
// DATE CLAUSE — applied in application-grain WHERE
// ──────────────────────────────────────────────────────────────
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
        return `AND EXISTS (
            SELECT 1 FROM policies p2
            WHERE p2.application_id = a.id AND p2.created_at >= ${ps}
        )`;
    } else if (dateBasis === 'COMMISSION_SETTLED') {
        // Strict settlement basis: requires PAID commission status AND a real carrier statement date.
        // Pending/post-dated rows never qualify under this filter.
        return `AND EXISTS (
            SELECT 1 FROM policies p2
            JOIN policy_commissions pc2 ON pc2.policy_id = p2.id
            WHERE p2.application_id = a.id
              AND pc2.commission_status = 'PAID'
              AND pc2.carrier_statement_date IS NOT NULL
              AND pc2.carrier_statement_date >= ${ps}
        )`;
    } else {
        // LEAD_CREATED — must use the same dual-path aliases as app_base
        return `AND COALESCE(l_direct.created_at, l_indirect.created_at) >= ${ps}`;
    }
}

// ──────────────────────────────────────────────────────────────
// CORE: fetchInterceptReport
// All grouped analytics computed IN SQL across the full filtered
// population. Only detail rows are capped.
// ──────────────────────────────────────────────────────────────
export async function fetchInterceptReport(
    client: PoolClient,
    filters: InterceptFilters
): Promise<InterceptReport> {
    const period    = filters.period   ?? 'ALL_TIME';
    const dateBasis = filters.dateBasis ?? 'APPLICATION_SUBMITTED';
    const dateClause = buildDateClause(dateBasis, period);

    const values: any[] = [];
    let idx = 1;

    // Campaign filter — dual-path JSONB extraction mirrors the app_base CTE aliases
    const campaignClause = filters.campaign
        ? (() => { values.push(`%${filters.campaign}%`); return `AND COALESCE(l_direct.raw_source_data->>'utm_campaign', l_indirect.raw_source_data->>'utm_campaign', 'Organic') ILIKE $${idx++}`; })()
        : '';
    const carrierClause = filters.previousCarrier
        ? (() => { values.push(`%${filters.previousCarrier}%`); return `AND pcn.prev_carrier_resolved ILIKE $${idx++}`; })()
        : '';
    const agentClause = filters.agentId
        ? (() => { values.push(filters.agentId); return `AND c.assigned_agent_id = $${idx++}`; })()
        : '';
    const productClause = filters.productType
        ? (() => { values.push(filters.productType); return `AND a.product_type = $${idx++}`; })()
        : '';

    const sql = `
        WITH
        -- ⓪ Normalize previous carrier names from sold sheet raw data
        --    Priority: 1) carriers table via previous_carrier_id, 2) sold_import_rows raw JSON, 3) Unknown
        --    Case-insensitive normalization collapses aliases (tru stage / TruStage / TRUSTAGE → TruStage)
        prev_carrier_norm AS (
            SELECT
                a.id AS application_id,
                CASE
                    WHEN pc.name IS NOT NULL AND pc.name != 'Unknown' THEN pc.name
                    ELSE (
                        SELECT CASE LOWER(TRIM(COALESCE(sir_inner.raw_row_json::jsonb->>'Previous carrier ', '')))
                            WHEN '' THEN NULL
                            WHEN 'n/a' THEN NULL
                            WHEN 'na' THEN NULL
                            WHEN 'none' THEN NULL
                            WHEN 'nonr' THEN NULL
                            WHEN '-' THEN NULL
                            -- TruStage aliases
                            WHEN 'trustage' THEN 'TruStage'
                            WHEN 'tru stage' THEN 'TruStage'
                            WHEN 'truestage' THEN 'TruStage'
                            WHEN 'tru' THEN 'TruStage'
                            -- AIG / American General aliases
                            WHEN 'aig' THEN 'American General / AIG'
                            WHEN 'american general' THEN 'American General / AIG'
                            WHEN 'agi' THEN 'American General / AIG'
                            WHEN 'aig/ref' THEN 'American General / AIG'
                            -- Lincoln Heritage aliases
                            WHEN 'lincoln heritage' THEN 'Lincoln Heritage'
                            WHEN 'lincolin heritage' THEN 'Lincoln Heritage'
                            WHEN 'lincoln herritage' THEN 'Lincoln Heritage'
                            WHEN 'lincoln' THEN 'Lincoln Heritage'
                            -- Colonial Penn aliases
                            WHEN 'colonial penn' THEN 'Colonial Penn'
                            -- Bankers Life aliases
                            WHEN 'bankers life' THEN 'Bankers Life'
                            -- Primerica
                            WHEN 'primerica' THEN 'Primerica'
                            -- Globe Life
                            WHEN 'globe' THEN 'Globe Life'
                            -- Foresters
                            WHEN 'foresters' THEN 'Foresters'
                            -- Mutual of Omaha
                            WHEN 'mutual of omaha' THEN 'Mutual of Omaha'
                            WHEN 'moo' THEN 'Mutual of Omaha'
                            -- American Income Life
                            WHEN 'american income' THEN 'American Income Life'
                            WHEN 'american income life' THEN 'American Income Life'
                            -- Pacific Life
                            WHEN 'pacific life' THEN 'Pacific Life'
                            -- New York Life
                            WHEN 'new york life' THEN 'New York Life'
                            -- Referral (keep as-is, not a carrier)
                            WHEN 'referral' THEN 'Referral'
                            WHEN 'refferal' THEN 'Referral'
                            -- Americo (previous carrier, not current)
                            WHEN 'americo' THEN 'Americo'
                            -- Humana
                            WHEN 'humana' THEN 'Humana'
                            ELSE
                                -- Secondary: prefix/pattern matching for compound names
                                CASE
                                    WHEN LOWER(TRIM(COALESCE(sir_inner.raw_row_json::jsonb->>'Previous carrier ', ''))) LIKE 'trustage%' THEN 'TruStage'
                                    WHEN LOWER(TRIM(COALESCE(sir_inner.raw_row_json::jsonb->>'Previous carrier ', ''))) LIKE 'tru stage%' THEN 'TruStage'
                                    WHEN LOWER(TRIM(COALESCE(sir_inner.raw_row_json::jsonb->>'Previous carrier ', ''))) LIKE 'referal%' THEN 'Referral'
                                    WHEN LOWER(TRIM(COALESCE(sir_inner.raw_row_json::jsonb->>'Previous carrier ', ''))) LIKE 'refferal%' THEN 'Referral'
                                    WHEN LOWER(TRIM(COALESCE(sir_inner.raw_row_json::jsonb->>'Previous carrier ', ''))) LIKE 'aig%' THEN 'American General / AIG'
                                    ELSE INITCAP(TRIM(sir_inner.raw_row_json::jsonb->>'Previous carrier '))
                                END
                        END
                        FROM policies p_sir
                        JOIN sold_import_rows sir_inner ON sir_inner.target_policy_id = p_sir.id
                        WHERE p_sir.application_id = a.id
                        LIMIT 1
                    )
                END AS prev_carrier_resolved
            FROM applications a
            LEFT JOIN carriers pc ON a.previous_carrier_id = pc.id
            WHERE a.status = 'ISSUED'
        ),

        -- ① Base application grain.
        --    Joins lead via applications.lead_source_id (direct FK) first,
        --    falls back via clients.source_lead_id for legacy records.
        --    UTM data extracted from leads.raw_source_data JSONB.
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
                COALESCE(pcn.prev_carrier_resolved, 'Unknown')                  AS previous_carrier_name,
                c.assigned_agent_id,
                a.client_id,

                -- Lead: prefer a.lead_source_id, fallback c.source_lead_id
                COALESCE(l_direct.id, l_indirect.id)                            AS lead_id,
                COALESCE(l_direct.created_at, l_indirect.created_at)            AS lead_created_at,
                COALESCE(
                    l_direct.raw_source_data->>'utm_source',
                    l_indirect.raw_source_data->>'utm_source',
                    'Direct'
                )                                                               AS utm_source,
                COALESCE(
                    l_direct.raw_source_data->>'utm_medium',
                    l_indirect.raw_source_data->>'utm_medium'
                )                                                               AS utm_medium,
                COALESCE(
                    l_direct.raw_source_data->>'utm_campaign',
                    l_indirect.raw_source_data->>'utm_campaign',
                    'Organic'
                )                                                               AS utm_campaign,
                COALESCE(
                    l_direct.raw_source_data->>'utm_content',
                    l_indirect.raw_source_data->>'utm_content'
                )                                                               AS utm_content,
                COALESCE(
                    l_direct.raw_source_data->>'utm_adset',
                    l_indirect.raw_source_data->>'utm_adset'
                )                                                               AS utm_adset,
                COALESCE(
                    l_direct.raw_source_data->>'utm_ad',
                    l_indirect.raw_source_data->>'utm_ad'
                )                                                               AS utm_ad,
                COALESCE(
                    l_direct.raw_source_data->>'fbclid',
                    l_indirect.raw_source_data->>'fbclid'
                )                                                               AS fbclid

            FROM applications a
            JOIN clients c ON a.client_id = c.id
            JOIN prev_carrier_norm pcn ON pcn.application_id = a.id
            -- Direct lead FK on application (preferred path)
            LEFT JOIN leads l_direct ON l_direct.id = a.lead_source_id
            -- Indirect lead via client.source_lead_id (fallback for older records)
            LEFT JOIN leads l_indirect ON l_indirect.id = c.source_lead_id
            WHERE a.status = 'ISSUED'
              ${dateClause}
              ${campaignClause}
              ${carrierClause}
              ${agentClause}
              ${productClause}
              -- Enforce sold-only business: deal must have at least one policy written
              AND EXISTS (SELECT 1 FROM policies p_req WHERE p_req.application_id = a.id)
        ),

        -- ② Policy aggregates per application — correct COUNT, correct status priority
        policy_agg AS (
            SELECT
                p.application_id,
                COUNT(p.id)                     AS policy_count,
                SUM(COALESCE(p.annual_premium, 0)) AS placed_annual_premium,
                -- Single representative status: highest-priority status wins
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
            WHERE p.application_id IN (SELECT application_id FROM app_base)
            GROUP BY p.application_id
        ),

        -- ③ Commission aggregates per application.
        --    Uses commission_status (payout lifecycle) — NOT comp_status (calculation state).
        --    paid_commission = pc.paid_commission when commission_status = 'PAID'
        --    Chargeback = commission_status = 'CHARGEBACK'
        commission_agg AS (
            SELECT
                p.application_id,
                -- Calculation-grade estimates (comp_status = CALCULATED or any)
                SUM(pc.agent_commission_amount)                                 AS est_agent_commission,
                SUM(pc.agency_gross_commission)                                 AS est_agency_gross,
                SUM(pc.agency_net_override_spread)                              AS est_net_margin,
                -- Payout lifecycle aggregates (commission_status)
                SUM(
                    CASE WHEN pc.commission_status::text = 'PAID'
                    THEN COALESCE(pc.paid_commission, 0) ELSE 0 END
                )                                                               AS paid_commission,
                -- Representative payout status for display
                (ARRAY_AGG(pc.commission_status ORDER BY
                    CASE pc.commission_status::text
                        WHEN 'PAID'        THEN 5
                        WHEN 'CHARGEBACK'  THEN 4
                        WHEN 'POST_DATED'  THEN 3
                        WHEN 'PENDING'     THEN 2
                        ELSE 1
                    END DESC
                ))[1]                                                           AS commission_status,
                -- Chargeback flag driven strictly by commission_status
                BOOL_OR(pc.commission_status::text = 'CHARGEBACK')                    AS has_chargeback
            FROM policies p
            JOIN policy_commissions pc ON pc.policy_id = p.id
            WHERE p.application_id IN (SELECT application_id FROM app_base)
            GROUP BY p.application_id
        ),

        -- ④ Full deal grain — no limit, used for ALL grouped analytics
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
                COALESCE(pa.policy_status::text, 'NO_POLICY')            AS policy_status,
                COALESCE(ca.commission_status::text, 'NO_COMMISSION')    AS commission_status,
                COALESCE(ca.est_agent_commission, 0)::numeric            AS est_agent_commission,
                COALESCE(ca.est_agency_gross, 0)::numeric                AS est_agency_gross,
                COALESCE(ca.est_net_margin, 0)::numeric                  AS est_net_margin,
                COALESCE(ca.paid_commission, 0)::numeric                 AS paid_commission,
                COALESCE(ca.has_chargeback, false)                       AS is_chargeback,
                -- Agent
                u.first_name || ' ' || u.last_name                       AS agent_name,
                u.role                                                    AS agent_role
            FROM app_base ab
            LEFT JOIN policy_agg pa       ON pa.application_id       = ab.application_id
            LEFT JOIN commission_agg ca   ON ca.application_id       = ab.application_id
            LEFT JOIN users u             ON u.id                    = ab.assigned_agent_id
        ),

        -- ⑤ Totals — computed across FULL matching population (no limit)
        totals_agg AS (
            SELECT
                COUNT(*)                                                         AS applications,
                -- True policy total
                SUM(policy_count)                                                AS policies_placed,
                ROUND(
                    COUNT(*) FILTER (WHERE policy_status::text IN ('IN_FORCE', 'ACTIVE'))::numeric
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
        ),

        -- ⑥ By-carrier grouped analytics — FULL population
        by_carrier_agg AS (
            SELECT
                previous_carrier_name                                            AS group_key,
                NULL::text                                                       AS group_key_2,
                COUNT(*)                                                         AS application_count,
                -- True policy total (sum of actual policies per deal)
                SUM(policy_count)                                                AS policy_count,
                -- Placement rate: % of sold applications that yield an IN_FORCE policy
                ROUND(
                    COUNT(*) FILTER (WHERE policy_status::text IN ('IN_FORCE', 'ACTIVE'))::numeric
                    / NULLIF(COUNT(*)::numeric, 0) * 100
                )::int                                                           AS placement_rate,
                SUM(annual_premium)                                              AS annual_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                           AS chargeback_count
            FROM deal_grain
            GROUP BY previous_carrier_name
        ),

        -- ⑦ By-campaign grouped analytics — FULL population
        by_campaign_agg AS (
            SELECT
                utm_campaign                                                     AS group_key,
                NULL::text                                                       AS group_key_2,
                COUNT(*)                                                         AS application_count,
                -- True policy total
                SUM(policy_count)                                                AS policy_count,
                ROUND(
                    COUNT(*) FILTER (WHERE policy_status::text IN ('IN_FORCE', 'ACTIVE'))::numeric
                    / NULLIF(COUNT(*)::numeric, 0) * 100
                )::int                                                           AS placement_rate,
                SUM(annual_premium)                                              AS annual_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                           AS chargeback_count
            FROM deal_grain
            GROUP BY utm_campaign
        ),

        -- ⑧ Carrier × Campaign cross-tab — FULL population
        by_carrier_campaign_agg AS (
            SELECT
                previous_carrier_name                                            AS group_key,
                utm_campaign                                                     AS group_key_2,
                COUNT(*)                                                         AS application_count,
                -- True policy total
                SUM(policy_count)                                                AS policy_count,
                ROUND(
                    COUNT(*) FILTER (WHERE policy_status::text IN ('IN_FORCE', 'ACTIVE'))::numeric
                    / NULLIF(COUNT(*)::numeric, 0) * 100
                )::int                                                           AS placement_rate,
                SUM(annual_premium)                                              AS annual_premium,
                SUM(placed_annual_premium)                                       AS placed_premium,
                SUM(est_agency_gross)                                            AS est_agency_gross,
                SUM(est_agent_commission)                                        AS est_agent_commission,
                SUM(est_net_margin)                                              AS est_net_margin,
                SUM(paid_commission)                                             AS paid_commission,
                COUNT(*) FILTER (WHERE is_chargeback)                           AS chargeback_count
            FROM deal_grain
            GROUP BY previous_carrier_name, utm_campaign
        )

        -- ── Final result set ───────────────────────────────────────────
        -- Returns all grouped analytics + totals in one round-trip.
        -- Detail rows are limited to 500 for UI; grouped rows are unlimited.
        SELECT 'detail'         AS __type, to_jsonb(dg)         AS __row
        FROM (SELECT * FROM deal_grain ORDER BY application_created_at DESC LIMIT 500) dg

        UNION ALL
        SELECT 'by_carrier'     AS __type, to_jsonb(bca)        AS __row FROM by_carrier_agg bca
        UNION ALL
        SELECT 'by_campaign'    AS __type, to_jsonb(bcamp)       AS __row FROM by_campaign_agg bcamp
        UNION ALL
        SELECT 'by_cc'          AS __type, to_jsonb(bcc)         AS __row FROM by_carrier_campaign_agg bcc
        UNION ALL
        SELECT 'totals'         AS __type, to_jsonb(t)           AS __row FROM totals_agg t;
    `;

    const { rows } = await client.query(sql, values);

    // Deserialize the type-tagged result set
    const detail: DealGrainRow[] = [];
    const by_carrier: InterceptGroupRow[] = [];
    const by_campaign: InterceptGroupRow[] = [];
    const by_carrier_campaign: InterceptGroupRow[] = [];
    let rawTotals: any = null;

    for (const r of rows) {
        const d = r.__row;
        switch (r.__type) {
            case 'detail':
                detail.push(d as DealGrainRow);
                break;
            case 'by_carrier':
                by_carrier.push({
                    ...d,
                    placement_rate: Number(d.placement_rate ?? 0)
                });
                break;
            case 'by_campaign':
                by_campaign.push({
                    ...d,
                    placement_rate: Number(d.placement_rate ?? 0)
                });
                break;
            case 'by_cc':
                by_carrier_campaign.push({
                    ...d,
                    placement_rate: Number(d.placement_rate ?? 0)
                });
                break;
            case 'totals':
                rawTotals = d;
                break;
        }
    }

    // Sort grouped views by placed premium desc
    const sortByPlaced = (a: InterceptGroupRow, b: InterceptGroupRow) =>
        Number(b.placed_premium) - Number(a.placed_premium);
    by_carrier.sort(sortByPlaced);
    by_campaign.sort(sortByPlaced);
    by_carrier_campaign.sort(sortByPlaced);

    const apps = Number(rawTotals?.applications ?? 0);
    const placed = Number(rawTotals?.policies_placed ?? 0);

    const totals = {
        applications: apps,
        policies_placed: placed,
        placement_rate: Number(rawTotals?.placement_rate ?? 0),
        annual_premium: Number(rawTotals?.annual_premium ?? 0),
        placed_premium: Number(rawTotals?.placed_premium ?? 0),
        est_agency_gross: Number(rawTotals?.est_agency_gross ?? 0),
        est_agent_commission: Number(rawTotals?.est_agent_commission ?? 0),
        est_net_margin: Number(rawTotals?.est_net_margin ?? 0),
        paid_commission: Number(rawTotals?.paid_commission ?? 0),
        chargeback_count: Number(rawTotals?.chargeback_count ?? 0)
    };

    return { rows: detail, by_carrier, by_campaign, by_carrier_campaign, totals };
}
