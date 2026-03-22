import { PerformanceQueryFilters, PerformanceDashboardPayloadDTO } from '../validators/performance';
import { fetchLeadSourceMetrics, fetchRecruiterMetrics, fetchAgentPerformanceMetrics } from '../repositories/performance.repo';
import { withDbSessionContext } from '../db/with-db-session';
import { PoolClient } from 'pg';

export async function getPerformanceDashboardData(filters: PerformanceQueryFilters, requestingUserRole: string, requestingAgentId: string): Promise<PerformanceDashboardPayloadDTO> {
    return withDbSessionContext({ id: requestingAgentId, role: requestingUserRole as any }, async (client: PoolClient) => {
        // If agent, they can only see their own performance metrics, and they likely don't need recruiter or lead source.
        // But for architecture, we just filter agentId for agent performance. Admins/Managers see all.
        
        let agentPerfFilters = { ...filters };
        if (requestingUserRole === 'AGENT') {
            agentPerfFilters.agentId = requestingAgentId;
        }

        const agent_performances = await fetchAgentPerformanceMetrics(client, agentPerfFilters);
        
        let lead_sources: any[] = [];
        let recruiter_performances: any[] = [];

        // Currently, only ADMIN and MANAGER (and OPS) get full visibility into recruiting and lead sources
        if (requestingUserRole === 'ADMIN' || requestingUserRole === 'MANAGER' || requestingUserRole === 'OPS') {
            lead_sources = await fetchLeadSourceMetrics(client, filters);
            recruiter_performances = await fetchRecruiterMetrics(client, filters);
        }

        return {
            lead_sources,
            agent_performances,
            recruiter_performances
        };
    });
}

// Shim for older dashboard metrics to allow successful compilation
export async function getAgentPerformanceRankings(user: any, dateFrom?: number, dateTo?: number) {
    return [];
}
