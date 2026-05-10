import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { LeaderboardQueryFilters, LeaderboardResponseDto, LeaderboardRankDto, RawAgentMetricDto } from '../validators/leaderboards';
import { fetchWrittenMetrics, fetchPlacedMetrics, fetchPaidMetrics, fetchFinancialLeaderboardMetrics, fetchAgentsMetadata, fetchAgentEfficiencyFacts } from '../repositories/leaderboards.repo';

function resolvePeriodBounds(period?: string): { dateFrom?: string; dateTo?: string } {
  const now = new Date();
  const end = new Date(now);
  const start = new Date(now);

  if (period === 'today') {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (period === 'week') {
    const day = start.getDay();
    const diff = (day + 6) % 7;
    start.setDate(start.getDate() - diff);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (period === 'month') {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (period === 'year') {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else {
    return {};
  }

  return {
    dateFrom: start.toISOString(),
    dateTo: end.toISOString()
  };
}

export async function constructLeaderboardService(user: AppUser, baseFilters: LeaderboardQueryFilters): Promise<LeaderboardResponseDto> {
    if (baseFilters.mode === 'override' && !['ADMIN', 'OPS'].includes(user.role)) {
        throw { status: 403, code: 'FORBIDDEN', message: 'Net Override visibility is restricted to Admin & Operations.' };
    }

    // Resolve Scoped Organization
    let scopedOrganizationId: string | undefined = undefined;
    if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_MANAGER') {
        scopedOrganizationId = user.organization_id;
    } else if (user.role !== 'ADMIN' && user.role !== 'OPS') {
        scopedOrganizationId = user.organization_id; // Fallback
    } else if (['ADMIN', 'OPS'].includes(user.role)) {
        if (baseFilters.organizationId) {
            scopedOrganizationId = baseFilters.organizationId;
        }
    }

    // Explicitly map UI period bounds accurately downwards unless custom overlaps.
    const resolvedBounds = resolvePeriodBounds(baseFilters.period);
    const filters = {
        ...baseFilters,
        dateFrom: baseFilters.dateFrom || resolvedBounds.dateFrom,
        dateTo: baseFilters.dateTo || resolvedBounds.dateTo
    };

    return await withDbSessionContext(user, async (client) => {
        // Mode-Driven execution fetching uniquely targeted paths.
        let writtenData: RawAgentMetricDto[] = [];
        let placedData: RawAgentMetricDto[] = [];
        let paidData: RawAgentMetricDto[] = [];
        let commissionData: RawAgentMetricDto[] = [];
        let overrideData: RawAgentMetricDto[] = [];

        if (filters.mode === 'written' || filters.mode === 'all') writtenData = await fetchWrittenMetrics(client, filters, scopedOrganizationId);
        if (filters.mode === 'placed' || filters.mode === 'all') placedData = await fetchPlacedMetrics(client, filters, scopedOrganizationId);
        if (filters.mode === 'paidCommission' || filters.mode === 'all') paidData = await fetchPaidMetrics(client, filters, scopedOrganizationId);
        if (filters.mode === 'commission' || filters.mode === 'all') commissionData = await fetchFinancialLeaderboardMetrics(client, filters, 'commission', scopedOrganizationId);
        if (filters.mode === 'override' || filters.mode === 'all') overrideData = await fetchFinancialLeaderboardMetrics(client, filters, 'override', scopedOrganizationId);

        // Assembler Map merging uniquely by agent_id natively
        const unifiedMap = new Map<string, Omit<LeaderboardRankDto, 'rank' | 'agent_name'>>();

        const ensureAgent = (id: string) => {
            if (!unifiedMap.has(id)) {
                unifiedMap.set(id, { agent_id: id, total_written_premium: 0, total_placed_premium: 0, total_paid_commission: 0, total_commission: 0, total_override: 0, deal_count: 0 });
            }
        };

        writtenData.forEach(d => { ensureAgent(d.agent_id); const r = unifiedMap.get(d.agent_id)!; r.total_written_premium += d.metric_value; r.deal_count = (r.deal_count || 0) + d.deal_count; });
        placedData.forEach(d => { ensureAgent(d.agent_id); const r = unifiedMap.get(d.agent_id)!; r.total_placed_premium += d.metric_value; r.deal_count = (r.deal_count || 0) + d.deal_count; });
        paidData.forEach(d => { ensureAgent(d.agent_id); const r = unifiedMap.get(d.agent_id)!; r.total_paid_commission += d.metric_value; r.deal_count = (r.deal_count || 0) + d.deal_count; });
        commissionData.forEach(d => { ensureAgent(d.agent_id); const r = unifiedMap.get(d.agent_id)!; r.total_commission += d.metric_value; r.deal_count = (r.deal_count || 0) + d.deal_count; });
        overrideData.forEach(d => { ensureAgent(d.agent_id); const r = unifiedMap.get(d.agent_id)!; r.total_override += d.metric_value; r.deal_count = (r.deal_count || 0) + d.deal_count; });

        // Flatten mapping safely picking keys out explicitly
        let resultsArray = Array.from(unifiedMap.values());

        // For "all" mode, deal_count gets heavily inflated. The user specification requests deletion here.
        if (filters.mode === 'all') {
            resultsArray.forEach(r => { delete r.deal_count; });
        }

        // Resolve metadata prior to sorting so alphabetical Tie-Break scales over visual target explicitly
        // Fetch CPA efficiency facts for tie-breakers
        const efficiencyFacts = await fetchAgentEfficiencyFacts(client, filters);
        const metadata = await fetchAgentsMetadata(client, Array.from(unifiedMap.keys()));

        const mergedRankings = resultsArray.map(r => {
             const efficiency = efficiencyFacts[r.agent_id];
             const cpa = efficiency?.cpa || 0;
             const spend_attributed = efficiency?.spend_attributed || 0;
             const sold_deals_attributed = efficiency?.sold_deals_attributed || 0;
             const cpa_valid_tiebreaker = sold_deals_attributed > 0;
             return {
                 agent_name: metadata[r.agent_id] ? `${metadata[r.agent_id].first_name} ${metadata[r.agent_id].last_name}` : 'Unknown Agent',
                 cpa,
                 spend_attributed,
                 sold_deals_attributed,
                 cpa_valid_tiebreaker,
                 ...r
             };
        });

        mergedRankings.sort((a, b) => {
            let primaryDiff = 0;
            switch (filters.mode) {
                case 'placed': primaryDiff = b.total_placed_premium - a.total_placed_premium; break;
                case 'paidCommission': primaryDiff = b.total_paid_commission - a.total_paid_commission; break;
                case 'commission': primaryDiff = b.total_commission - a.total_commission; break;
                case 'override': primaryDiff = b.total_override - a.total_override; break;
                case 'written':
                case 'all':
                default:
                    primaryDiff = b.total_written_premium - a.total_written_premium; break;
            }

            if (primaryDiff !== 0) return primaryDiff;
            const dealDiff = (b.deal_count || 0) - (a.deal_count || 0);
            if (dealDiff !== 0) return dealDiff;

            // Tie-Breaker: CPA (lower is better)
            if (a.cpa_valid_tiebreaker && b.cpa_valid_tiebreaker) {
                const cpaDiff = a.cpa - b.cpa;
                if (cpaDiff !== 0) return cpaDiff;
            } else if (a.cpa_valid_tiebreaker && !b.cpa_valid_tiebreaker) {
                return -1; // a ranks higher
            } else if (!a.cpa_valid_tiebreaker && b.cpa_valid_tiebreaker) {
                return 1; // b ranks higher
            }

            return a.agent_name.localeCompare(b.agent_name);
        });

        let finalRankings: LeaderboardRankDto[] = mergedRankings.map((r, i) => ({ rank: i + 1, ...r }));
        if (filters.limit) finalRankings = finalRankings.slice(0, filters.limit);

        return {
            mode: filters.mode,
            period: filters.period,
            filters_applied: { dateFrom: filters.dateFrom, dateTo: filters.dateTo },
            rankings: finalRankings
        };
    });
}
