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
export async function fetchWrittenMetrics(client: PoolClient, filters: LeaderboardQueryFilters): Promise<RawAgentMetricDto[]> {
    const { clause, values } = buildDateClause('a.submission_date', filters);
    const { rows } = await client.query(`
        SELECT a.agent_id, SUM(a.annual_premium) AS metric_value, COUNT(*) AS deal_count
        FROM applications a
        WHERE ${buildEligibleAgentClause('a')} ${clause}
        GROUP BY a.agent_id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// 2. Placed Premium
// Rule: Applications in In-Force status placed during the window using effective_date
export async function fetchPlacedMetrics(client: PoolClient, filters: LeaderboardQueryFilters): Promise<RawAgentMetricDto[]> {
    const { clause, values } = buildDateClause('effective_date', filters);
    const { rows } = await client.query(`
        SELECT p.agent_id, SUM(a.annual_premium) AS metric_value, COUNT(DISTINCT p.id) AS deal_count
        FROM policies p
        JOIN applications a ON p.application_id = a.id
        WHERE p.status = 'IN_FORCE' ${clause}
        GROUP BY p.agent_id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// 3. Paid Commission
// Rule: Commissions paid during the window checking carrier_statement_date
export async function fetchPaidMetrics(client: PoolClient, filters: LeaderboardQueryFilters): Promise<RawAgentMetricDto[]> {
    const { clause, values } = buildDateClause('carrier_statement_date', filters);
    const { rows } = await client.query(`
        SELECT agent_id, SUM(paid_commission) AS metric_value, COUNT(DISTINCT policy_id) AS deal_count
        FROM policy_commissions
        WHERE commission_status = 'PAID' ${clause}
        GROUP BY agent_id;
    `, values);
    return rows.map(r => ({ agent_id: r.agent_id, metric_value: parseFloat(r.metric_value), deal_count: parseInt(r.deal_count, 10) }));
}

// 4. Financial Analytics (Phase 3 Engine)
// Rule: Calculated margins based strictly on the business date cascade hierarchy
export async function fetchFinancialLeaderboardMetrics(client: PoolClient, filters: LeaderboardQueryFilters, metricType: 'commission' | 'override'): Promise<RawAgentMetricDto[]> {
    const businessDateColumn = `COALESCE(p.effective_date, a.submission_date, pc.created_at)`;
    const { clause, values } = buildDateClause(businessDateColumn, filters);
    
    const metricColumn = metricType === 'commission' ? 'pc.agent_commission_amount' : 'pc.agency_net_override_spread';

    const { rows } = await client.query(`
        SELECT 
            u.id as agent_id, 
            COALESCE(SUM(${metricColumn}), 0) AS metric_value, 
            COUNT(DISTINCT pc.policy_id) AS deal_count
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN users u ON a.agent_id = u.id
        WHERE pc.comp_status = 'CALCULATED' AND pc.commission_status != 'CHARGEBACK' AND ${buildEligibleAgentClause('a')} ${clause}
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

export async function getLiveLeaderboard(client: PoolClient, period: LivePeriod, currentUserId: string): Promise<LiveLeaderboardResponse> {
    let dateClause = '';
    if (period === 'DAY') dateClause = "AND a.submission_date >= current_date";
    if (period === 'WEEK') dateClause = "AND a.submission_date >= date_trunc('week', current_date)";
    if (period === 'MONTH') dateClause = "AND a.submission_date >= date_trunc('month', current_date)";

    const { rows } = await client.query(`
        SELECT 
            u.id as agent_id,
            u.first_name,
            u.last_name,
            COALESCE(SUM(a.annual_premium), 0) as total_premium,
            COALESCE(SUM(pc.agent_commission_amount), 0) as total_commission,
            COUNT(a.id) as deals_count
        FROM applications a
        JOIN users u ON u.id = a.agent_id
        LEFT JOIN policies p ON p.application_id = a.id
        LEFT JOIN policy_commissions pc ON pc.policy_id = p.id
        WHERE (
            a.status NOT IN ('CANCELLED', 'DRAFT', 'DECLINED', 'NOT_TAKEN')
            AND (p.status IS NULL OR p.status NOT IN ('CANCELLED', 'LAPSED', 'SURRENDERED', 'DEATH_CLAIM'))
            AND (pc.commission_status IS NULL OR pc.commission_status != 'CHARGEBACK')
        )
        ${dateClause}
        GROUP BY u.id
        ORDER BY total_premium DESC;
    `);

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
            gap_to_first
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
