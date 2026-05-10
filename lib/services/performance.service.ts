import { PerformanceQueryFilters, PerformanceDashboardPayloadDTO } from '../validators/performance';
import { fetchLeadSourceMetrics, fetchRecruiterMetrics, fetchAgentPerformanceMetrics } from '../repositories/performance.repo';
import { withDbSessionContext } from '../db/with-db-session';
import { PoolClient } from 'pg';

import { AppUser } from '../db/with-db-session';

export async function getPerformanceDashboardData(filters: PerformanceQueryFilters, user: AppUser): Promise<PerformanceDashboardPayloadDTO> {
    return withDbSessionContext(user, async (client: PoolClient) => {
        // Resolve Scoped Organization
        let scopedOrganizationId: string | undefined = undefined;
        if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_MANAGER') {
            scopedOrganizationId = user.organization_id;
        } else if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            scopedOrganizationId = user.organization_id; // Fallback
        } else if (['ADMIN', 'OPS'].includes(user.role)) {
            if (filters.organizationId) {
                scopedOrganizationId = filters.organizationId;
            }
        }

        let agentPerfFilters = { ...filters };
        if (user.role === 'AGENT' || user.membership_role === 'ORG_AGENT') {
            agentPerfFilters.agentId = user.id;
        }

        const agent_performances = await fetchAgentPerformanceMetrics(client, agentPerfFilters, scopedOrganizationId);
        
        let lead_sources: any[] = [];
        let recruiter_performances: any[] = [];

        // Currently, only ADMIN and MANAGER (and OPS) get full visibility into recruiting and lead sources
        if (['ADMIN', 'OPS', 'MANAGER', 'ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.role) || ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '')) {
            lead_sources = await fetchLeadSourceMetrics(client, filters, scopedOrganizationId);
            recruiter_performances = await fetchRecruiterMetrics(client, filters, scopedOrganizationId);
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
