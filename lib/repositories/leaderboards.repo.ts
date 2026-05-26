import { PoolClient } from 'pg';
import { RawAgentMetricDto, LeaderboardQueryFilters } from '../validators/leaderboards';
import { buildEligibleAgentClause } from './common.sql';

// Shared internal helper building half-open date constraints natively mirroring standard conventions: [start, end)
function buildDateClause(prefix: string, filters: LeaderboardQueryFilters): { clause: string, values: any[] } {
    let clause = ``;
    const values: any[] = [];
    if (filters.dateFrom) { clause += ` AND ${prefix} >= $${values.length + 1}`; values.push(filters.dateFrom); }
    if (filters.dateTo) { clause += ` AND ${prefix} < $${values.length + 1}`; values.push(filters.dateTo); }
    return { clause, values };
}

// 1. Written Premium
// Rule: Applications submitted during the window
export async function fetchWrittenMetrics(client: PoolClient, filters: LeaderboardQueryFilters, scopedOrganizationId?: string): Promise<RawAgentMetricDto[]> {
    const { clause, values } = buildDateClause('a.created_at', filters);
    let orgFilter = '';
    if (scopedOrganizationId) {
        orgFilter = `AND a.organization_id = $${values.length + 1}`;
        values.push(scopedOrganizationId);
    }
    const { rows } = await client.query(`
        SELECT a.agent_id, SUM(a.annual_premium) AS metric_value, COUNT(*) AS deal_count
        FROM applications a
        WHERE ${buildEligibleAgentClause('a')} ${clause} ${orgFilter}
        GROUP BY a.agent_id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// 2. Placed Premium
// Rule: Applications in In-Force status placed during the window using effective_date
export async function fetchPlacedMetrics(client: PoolClient, filters: LeaderboardQueryFilters, scopedOrganizationId?: string): Promise<RawAgentMetricDto[]> {
    const { clause, values } = buildDateClause('effective_date', filters);
    let orgFilter = '';
    if (scopedOrganizationId) {
        orgFilter = `AND p.organization_id = $${values.length + 1}`;
        values.push(scopedOrganizationId);
    }
    const { rows } = await client.query(`
        SELECT p.agent_id, SUM(a.annual_premium) AS metric_value, COUNT(DISTINCT p.id) AS deal_count
        FROM policies p
        JOIN applications a ON p.application_id = a.id
        WHERE p.status IN ('IN_FORCE','ACTIVE') ${clause} ${orgFilter}
        GROUP BY p.agent_id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// 3. Paid Commission
// Rule: Commissions paid during the window checking carrier_statement_date
export async function fetchPaidMetrics(client: PoolClient, filters: LeaderboardQueryFilters, scopedOrganizationId?: string): Promise<RawAgentMetricDto[]> {
    const { clause, values } = buildDateClause('c.carrier_statement_date', filters);
    let orgFilter = '';
    if (scopedOrganizationId) {
        orgFilter = `AND p.organization_id = $${values.length + 1}`;
        values.push(scopedOrganizationId);
    }
    const { rows } = await client.query(`
        SELECT p.agent_id, SUM(c.paid_commission) AS metric_value, COUNT(DISTINCT c.policy_id) AS deal_count
        FROM policy_commissions c
        JOIN policies p ON c.policy_id = p.id
        WHERE c.commission_status = 'PAID' ${clause} ${orgFilter}
        GROUP BY p.agent_id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// 4. Financial Analytics (Phase 3 Engine)
// Rule: Calculated margins based strictly on the business date cascade hierarchy
export async function fetchFinancialLeaderboardMetrics(client: PoolClient, filters: LeaderboardQueryFilters, metricType: 'commission' | 'override', scopedOrganizationId?: string): Promise<RawAgentMetricDto[]> {
    const businessDateColumn = `COALESCE(p.effective_date, a.created_at)`;
    const { clause, values } = buildDateClause(businessDateColumn, filters);
    
    const metricColumn = metricType === 'commission' ? 'pc.agent_commission_amount' : 'pc.agency_net_override_spread';

    let orgFilter = '';
    if (scopedOrganizationId) {
        orgFilter = `AND a.organization_id = $${values.length + 1}`;
        values.push(scopedOrganizationId);
    }

    const { rows } = await client.query(`
        SELECT 
            u.id as agent_id, 
            COALESCE(SUM(${metricColumn}), 0) AS metric_value, 
            COUNT(DISTINCT pc.policy_id) AS deal_count
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN users u ON a.agent_id = u.id
        WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status != 'CHARGEBACK' AND ${buildEligibleAgentClause('a')} ${clause} ${orgFilter}
        GROUP BY u.id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// Metadata Resolution Strategy ensuring decoupling
export async function fetchAgentsMetadata(client: PoolClient, agentIds: string[]): Promise<Record<string, { first_name: string, last_name: string }>> {
    if (agentIds.length === 0) return {};
    const placeholders = agentIds.map((_, i) => `$${i + 1}`).join(', ');
    const { rows } = await client.query(`SELECT id, first_name, last_name FROM users WHERE id IN (${placeholders});`, agentIds);
    return rows.reduce((acc, row) => ({ ...acc, [row.id]: { first_name: row.first_name, last_name: row.last_name } }), {});
}

// 5. Agent Efficiency Facts
export async function fetchAgentEfficiencyFacts(client: PoolClient, filters: LeaderboardQueryFilters): Promise<Record<string, { spend_attributed: number, sold_deals_attributed: number, cpa: number }>> {
    const { clause, values } = buildDateClause('attribution_date', filters);
    const { rows } = await client.query(`
        SELECT agent_id, SUM(spend_attributed) AS spend, SUM(sold_deals_attributed) AS sold_deals
        FROM agent_paid_media_facts
        WHERE 1=1 ${clause}
        GROUP BY agent_id;
    `, values);
    
    return rows.reduce((acc, row) => {
        const spend = parseFloat(row.spend) || 0;
        const deals = parseInt(row.sold_deals, 10) || 0;
        const cpa = deals > 0 ? (spend / deals) : 0;
        return { ...acc, [row.agent_id]: { spend_attributed: spend, sold_deals_attributed: deals, cpa } };
    }, {});
}

// 4. Live Leaderboard System (Pressure Engine)
export type LivePeriod = 'DAY' | 'WEEK' | 'MONTH' | 'ALL_TIME';

export interface LiveLeaderboardRow {
    rank: number;
    agent_id: string;
    first_name: string;
    last_name: string;
    total_premium: number;
    total_commission: number;
    deals_count: number;
    gap_to_next: number;
    gap_to_first: number;
    cpa?: number;
    spend_attributed?: number;
    sold_deals_attributed?: number;
    cpa_valid_tiebreaker?: boolean;
}

export interface LiveLeaderboardResponse {
    rankings: LiveLeaderboardRow[];
    currentUserContext: {
        rank: number | null;
        total: number;
        gap_to_next: number;
        gap_to_first: number;
    };
}

export async function getLiveLeaderboard(client: PoolClient, period: LivePeriod, currentUserId: string, scopedOrganizationId?: string): Promise<LiveLeaderboardResponse> {
    let dateClause = '';
    if (period === 'DAY') dateClause = "AND COALESCE(p.effective_date, a.created_at) >= current_date";
    if (period === 'WEEK') dateClause = "AND COALESCE(p.effective_date, a.created_at) >= date_trunc('week', current_date)";
    if (period === 'MONTH') dateClause = "AND COALESCE(p.effective_date, a.created_at) >= date_trunc('month', current_date)";

    let factsDateClause = '';
    if (period === 'DAY') factsDateClause = "AND attribution_date >= current_date";
    if (period === 'WEEK') factsDateClause = "AND attribution_date >= date_trunc('week', current_date)";
    if (period === 'MONTH') factsDateClause = "AND attribution_date >= date_trunc('month', current_date)";

    let orgFilter = '';
    const params: any[] = [];
    let pIdx = 1;
    if (scopedOrganizationId) {
        orgFilter = `AND a.organization_id = $${pIdx++}`;
        params.push(scopedOrganizationId);
    }

    const { rows } = await client.query(`
        WITH Facts AS (
            SELECT agent_id, SUM(spend_attributed) as spend, SUM(sold_deals_attributed) as deals
            FROM agent_paid_media_facts
            WHERE 1=1 ${factsDateClause}
            GROUP BY agent_id
        )
        SELECT 
            u.id as agent_id,
            u.first_name,
            u.last_name,
            COALESCE(SUM(a.annual_premium), 0) as total_premium,
            COALESCE(SUM(pc.agent_commission_amount), 0) as total_commission,
            COUNT(a.id) as deals_count,
            COALESCE(f.spend, 0) as spend_attributed,
            COALESCE(f.deals, 0) as sold_deals_attributed,
            CASE WHEN COALESCE(f.deals, 0) > 0 THEN COALESCE(f.spend, 0) / f.deals ELSE 0 END as cpa,
            CASE WHEN COALESCE(f.deals, 0) >= 1 THEN 1 ELSE 0 END as cpa_valid_tiebreaker
        FROM applications a
        JOIN users u ON u.id = a.agent_id
        LEFT JOIN policies p ON p.application_id = a.id
        LEFT JOIN policy_commissions pc ON pc.policy_id = p.id
        LEFT JOIN Facts f ON f.agent_id = u.id
        WHERE (
            a.status NOT IN ('CANCELLED', 'DRAFT', 'DECLINED', 'NOT_TAKEN')
            AND (p.status IS NULL OR p.status NOT IN ('CANCELLED', 'LAPSED', 'SURRENDERED', 'DEATH_CLAIM'))
            AND (pc.commission_status IS NULL OR pc.commission_status != 'CHARGEBACK')
        )
        AND (u.is_test_data IS NULL OR u.is_test_data = false)
        AND (a.is_test_data IS NULL OR a.is_test_data = false)
        ${dateClause}
        ${orgFilter}
        GROUP BY u.id, u.first_name, u.last_name, f.spend, f.deals
        ORDER BY 
            total_premium DESC, 
            COUNT(a.id) DESC,
            cpa_valid_tiebreaker DESC, 
            cpa ASC, 
            u.last_name ASC, 
            u.first_name ASC;
    `, params);

    const rankings: LiveLeaderboardRow[] = [];
    let currentUserTotal = 0;
    let currentUserRank: number | null = null;
    let currentUserGapToNext = 0;
    let currentUserGapToFirst = 0;

    const topPremium = rows.length > 0 ? parseFloat(rows[0].total_premium) : 0;

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const currentPremium = parseFloat(row.total_premium);
        const currentCommission = parseFloat(row.total_commission || "0");
        const nextPremium = (i > 0) ? parseFloat(rows[i - 1].total_premium) : currentPremium;

        const gap_to_next = nextPremium - currentPremium;
        const gap_to_first = topPremium - currentPremium;
        const rank = i + 1;

        rankings.push({
            rank,
            agent_id: row.agent_id,
            first_name: row.first_name,
            last_name: row.last_name,
            total_premium: currentPremium,
            total_commission: currentCommission,
            deals_count: parseInt(row.deals_count, 10),
            gap_to_next,
            gap_to_first,
            spend_attributed: parseFloat(row.spend_attributed),
            sold_deals_attributed: parseInt(row.sold_deals_attributed, 10),
            cpa: parseFloat(row.cpa),
            cpa_valid_tiebreaker: row.cpa_valid_tiebreaker === 1
        });

        if (row.agent_id === currentUserId) {
            currentUserRank = rank;
            currentUserTotal = currentPremium;
            currentUserGapToNext = gap_to_next;
            currentUserGapToFirst = gap_to_first;
        }
    }

    return {
        rankings,
        currentUserContext: {
            rank: currentUserRank,
            total: currentUserTotal,
            gap_to_next: currentUserGapToNext,
            gap_to_first: currentUserGapToFirst
        }
    };
}
