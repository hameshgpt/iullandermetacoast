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
// DEAL GRAIN ROW — one row per application
// ──────────────────────────────────────────────────────────────
export interface DealGrainRow {
    application_id: string;
    application_created_at: string;
    lead_created_at: string | null;

    // Source dimensions
    utm_source: string;
    utm_medium: string | null;
    utm_campaign: string;
    utm_content: string | null;
    utm_adset: string | null;
    utm_ad: string | null;
    fbclid: string | null;

    // Carrier dimension
    previous_carrier_name: string;

    // Agent
    agent_name: string | null;
    agent_role: string | null;

    // Product
    product_type: string | null;
    carrier_id: string | null;
    term_years: number | null;
    product_variant: string | null;

    // Status
    application_status: string;
    policy_status: string;
    commission_status: string;

    // Metrics
    annual_premium: number;
    placed_annual_premium: number;
    est_agent_commission: number;
    est_agency_gross: number;
    est_net_margin: number;
    paid_commission: number;
    is_chargeback: boolean;
}

// ──────────────────────────────────────────────────────────────
// GROUPED VIEWS
// ──────────────────────────────────────────────────────────────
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

// ──────────────────────────────────────────────────────────────
// HELPER: Date WHERE clause
// ──────────────────────────────────────────────────────────────
function buildDateClause(dateBasis: DateBasis, period: Period): string {
    if (period === 'ALL_TIME') return '';

    const periodSql =
        period === 'DAY' ? `CURRENT_DATE` :
        period === 'WEEK' ? `date_trunc('week', CURRENT_DATE)` :
        period === 'MONTH' ? `date_trunc('month', CURRENT_DATE)` :
        `date_trunc('year', CURRENT_DATE)`;

    if (dateBasis === 'APPLICATION_SUBMITTED') {
        return `AND a.created_at >= ${periodSql}`;
    } else if (dateBasis === 'POLICY_WRITTEN') {
        return `AND EXISTS (
            SELECT 1 FROM policies p2
            WHERE p2.application_id = a.id AND p2.created_at >= ${periodSql}
        )`;
    } else if (dateBasis === 'COMMISSION_SETTLED') {
        return `AND EXISTS (
            SELECT 1 FROM policies p2
            JOIN policy_commissions pc2 ON pc2.policy_id = p2.id
            WHERE p2.application_id = a.id
              AND COALESCE(pc2.carrier_statement_date, pc2.created_at::date) >= ${periodSql}
        )`;
    } else {
        // LEAD_CREATED — anchor to lead ingest date
        return `AND EXISTS (
            SELECT 1 FROM leads l2
            JOIN clients c2 ON c2.source_lead_id = l2.id
            WHERE c2.id = a.client_id AND l2.created_at >= ${periodSql}
        )`;
    }
}

// ──────────────────────────────────────────────────────────────
// CORE DEAL-GRAIN CTE QUERY
// One row per application. Never fans out on policy or commission.
// ──────────────────────────────────────────────────────────────
export async function fetchDealGrain(
    client: PoolClient,
    filters: InterceptFilters
): Promise<DealGrainRow[]> {
    const period = filters.period ?? 'ALL_TIME';
    const dateBasis = filters.dateBasis ?? 'APPLICATION_SUBMITTED';
    const dateClause = buildDateClause(dateBasis, period);

    const values: any[] = [];
    let idx = 1;

    const campaignClause = filters.campaign
        ? (() => { values.push(filters.campaign); return `AND COALESCE(l.utm_campaign, 'Organic') = $${idx++}`; })()
        : '';
    const carrierClause = filters.previousCarrier
        ? (() => { values.push(filters.previousCarrier); return `AND COALESCE(a.existing_carrier_name, 'New / Unknown') = $${idx++}`; })()
        : '';
    const agentClause = filters.agentId
        ? (() => { values.push(filters.agentId); return `AND a.assigned_agent_id = $${idx++}`; })()
        : '';
    const productClause = filters.productType
        ? (() => { values.push(filters.productType); return `AND a.product_type = $${idx++}`; })()
        : '';

    const sql = `
        WITH
        -- ① Policy aggregates: one row per application_id (aggregated up)
        policy_agg AS (
            SELECT
                p.application_id,
                COUNT(p.id)                                         AS policy_count,
                -- Prioritize meaningful statuses for single-value display
                MAX(CASE p.status
                    WHEN 'IN_FORCE'    THEN 8
                    WHEN 'PENDING_OPS_VERIFICATION' THEN 6
                    WHEN 'LAPSED'      THEN 4
                    WHEN 'CANCELLED'   THEN 3
                    WHEN 'CHARGEBACK'  THEN 2
                    WHEN 'DECLINED'    THEN 1
                    ELSE 0
                END)                                                AS policy_rank,
                FIRST_VALUE(p.status) OVER (
                    PARTITION BY p.application_id
                    ORDER BY CASE p.status
                        WHEN 'IN_FORCE'    THEN 8
                        WHEN 'PENDING_OPS_VERIFICATION' THEN 6
                        WHEN 'LAPSED'      THEN 4
                        WHEN 'CANCELLED'   THEN 3
                        WHEN 'CHARGEBACK'  THEN 2
                        WHEN 'DECLINED'    THEN 1
                        ELSE 0
                    END DESC NULLS LAST
                )                                                   AS policy_status,
                SUM(p.annual_premium)                               AS placed_annual_premium
            FROM policies p
            GROUP BY p.application_id, p.status
        ),
        -- Deduplicate policy_agg to one row per application
        policy_agg_deduped AS (
            SELECT DISTINCT ON (application_id)
                application_id,
                SUM(placed_annual_premium) OVER (PARTITION BY application_id) AS placed_annual_premium,
                COUNT(*) OVER (PARTITION BY application_id)                   AS policy_count,
                policy_status
            FROM policy_agg
            ORDER BY application_id, policy_rank DESC
        ),

        -- ② Commission aggregates: one row per application_id (via policy join)
        commission_agg AS (
            SELECT
                p.application_id,
                SUM(pc.agent_commission_amount)      AS est_agent_commission,
                SUM(pc.agency_gross_commission)      AS est_agency_gross,
                SUM(pc.agency_net_override_spread)   AS est_net_margin,
                SUM(CASE WHEN pc.comp_status IN ('PAID', 'SETTLED') THEN COALESCE(pc.paid_amount, 0) ELSE 0 END)
                                                     AS paid_commission,
                MAX(pc.comp_status)                  AS commission_status,
                BOOL_OR(pc.comp_status = 'CHARGEBACK') AS has_chargeback
            FROM policies p
            JOIN policy_commissions pc ON pc.policy_id = p.id
            GROUP BY p.application_id
        )

        SELECT
            a.id                                                        AS application_id,
            a.created_at                                                AS application_created_at,
            l.created_at                                                AS lead_created_at,

            -- Source dimensions (from lead; null-safe)
            COALESCE(l.utm_source, 'Direct')                            AS utm_source,
            l.utm_medium                                                AS utm_medium,
            COALESCE(l.utm_campaign, 'Organic')                         AS utm_campaign,
            l.utm_content                                               AS utm_content,
            l.utm_adset                                                 AS utm_adset,
            l.utm_ad                                                    AS utm_ad,
            l.fbclid                                                    AS fbclid,

            -- Carrier dimension
            COALESCE(a.existing_carrier_name, 'New / Unknown')          AS previous_carrier_name,

            -- Agent
            u.first_name || ' ' || u.last_name                         AS agent_name,
            u.role                                                      AS agent_role,

            -- Product
            a.product_type,
            a.carrier_id,
            a.term_years,
            a.product_variant,

            -- Status
            a.status                                                    AS application_status,
            COALESCE(pad.policy_status, 'NO_POLICY')                    AS policy_status,
            COALESCE(ca.commission_status, 'NO_COMMISSION')             AS commission_status,

            -- Metrics (application-anchored premium; placed premium from policies)
            COALESCE(a.annual_premium, 0)::numeric                      AS annual_premium,
            COALESCE(pad.placed_annual_premium, 0)::numeric             AS placed_annual_premium,
            COALESCE(ca.est_agent_commission, 0)::numeric               AS est_agent_commission,
            COALESCE(ca.est_agency_gross, 0)::numeric                   AS est_agency_gross,
            COALESCE(ca.est_net_margin, 0)::numeric                     AS est_net_margin,
            COALESCE(ca.paid_commission, 0)::numeric                    AS paid_commission,
            COALESCE(ca.has_chargeback, false)                          AS is_chargeback

        FROM applications a
        JOIN clients c ON a.client_id = c.id
        LEFT JOIN leads l ON c.source_lead_id = l.id
        LEFT JOIN users u ON a.assigned_agent_id = u.id
        LEFT JOIN policy_agg_deduped pad ON pad.application_id = a.id
        LEFT JOIN commission_agg ca ON ca.application_id = a.id
        WHERE 1=1
          ${dateClause}
          ${campaignClause}
          ${carrierClause}
          ${agentClause}
          ${productClause}
        ORDER BY a.created_at DESC
        LIMIT 2000;
    `;

    const { rows } = await client.query(sql, values);
    return rows as DealGrainRow[];
}

// ──────────────────────────────────────────────────────────────
// GROUPED AGGREGATIONS — computed in-process from deal grain
// Avoids second DB round-trip; grain is already resolved
// ──────────────────────────────────────────────────────────────

function aggregateRows(rows: DealGrainRow[], keyFn: (r: DealGrainRow) => string, key2Fn?: (r: DealGrainRow) => string): InterceptGroupRow[] {
    const map = new Map<string, InterceptGroupRow>();

    for (const r of rows) {
        const k = keyFn(r);
        const k2 = key2Fn ? key2Fn(r) : undefined;
        const mapKey = k2 ? `${k}|||${k2}` : k;

        if (!map.has(mapKey)) {
            map.set(mapKey, {
                group_key: k,
                group_key_2: k2,
                application_count: 0,
                policy_count: 0,
                placement_rate: 0,
                annual_premium: 0,
                placed_premium: 0,
                est_agency_gross: 0,
                est_agent_commission: 0,
                est_net_margin: 0,
                paid_commission: 0,
                chargeback_count: 0
            });
        }

        const g = map.get(mapKey)!;
        g.application_count += 1;
        if (r.policy_status !== 'NO_POLICY') g.policy_count += 1;
        g.annual_premium += Number(r.annual_premium);
        g.placed_premium += Number(r.placed_annual_premium);
        g.est_agency_gross += Number(r.est_agency_gross);
        g.est_agent_commission += Number(r.est_agent_commission);
        g.est_net_margin += Number(r.est_net_margin);
        g.paid_commission += Number(r.paid_commission);
        if (r.is_chargeback) g.chargeback_count += 1;
    }

    const result = Array.from(map.values()).map(g => ({
        ...g,
        placement_rate: g.application_count > 0
            ? Math.round((g.policy_count / g.application_count) * 100)
            : 0
    }));

    return result.sort((a, b) => b.placed_premium - a.placed_premium);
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
        est_net_margin: number;
        paid_commission: number;
    };
}

export async function fetchInterceptReport(
    client: PoolClient,
    filters: InterceptFilters
): Promise<InterceptReport> {
    const rows = await fetchDealGrain(client, filters);

    const by_carrier = aggregateRows(rows, r => r.previous_carrier_name);
    const by_campaign = aggregateRows(rows, r => r.utm_campaign);
    const by_carrier_campaign = aggregateRows(
        rows,
        r => r.previous_carrier_name,
        r => r.utm_campaign
    );

    const totals = {
        applications: rows.length,
        policies_placed: rows.filter(r => r.policy_status !== 'NO_POLICY').length,
        placement_rate: rows.length > 0
            ? Math.round((rows.filter(r => r.policy_status !== 'NO_POLICY').length / rows.length) * 100)
            : 0,
        annual_premium: rows.reduce((s, r) => s + Number(r.annual_premium), 0),
        placed_premium: rows.reduce((s, r) => s + Number(r.placed_annual_premium), 0),
        est_agency_gross: rows.reduce((s, r) => s + Number(r.est_agency_gross), 0),
        est_net_margin: rows.reduce((s, r) => s + Number(r.est_net_margin), 0),
        paid_commission: rows.reduce((s, r) => s + Number(r.paid_commission), 0)
    };

    return { rows, by_carrier, by_campaign, by_carrier_campaign, totals };
}
