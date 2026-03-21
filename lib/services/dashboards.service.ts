import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { DashboardQueryFilters, DashboardResponseDto } from '../validators/dashboards';
import { fetchKpiSummary, fetchQueueSummary, fetchPremiumByCarrier, fetchPremiumByAgent } from '../repositories/dashboards.repo';

export async function getDashboardSummaryService(user: AppUser, filters: DashboardQueryFilters): Promise<DashboardResponseDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce RBAC filtering implicitly:
        let boundedAgentId: string | undefined = undefined;

        if (user.role === 'AGENT') {
            boundedAgentId = user.id; // Strictly bound to self
        } else if (filters.targetUserId) {
            boundedAgentId = filters.targetUserId; // Let Managers drill-down seamlessly
        }

        const [kpi_summary, queue_summary, premium_by_carrier] = await Promise.all([
             fetchKpiSummary(client, filters, boundedAgentId),
             fetchQueueSummary(client, boundedAgentId),
             fetchPremiumByCarrier(client, filters, boundedAgentId)
        ]);
        
        // Premium by Agent only makes sense globally for non-agents
        let premium_by_agent: Record<string, number> = {};
        if (user.role !== 'AGENT' && !boundedAgentId) {
             premium_by_agent = await fetchPremiumByAgent(client);
        }

        return {
             kpi_summary,
             queue_summary,
             premium_by_carrier,
             premium_by_agent,
             recent_production: [] // Omitted for brevity, requires standard application listing query limits
        };
    });
}
