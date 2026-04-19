import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { fetchWorkloadMetrics, WorkloadIntelligenceDto } from '../repositories/workload.repo';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

// ═══════════════════════════════════════════════════════
// WORKLOAD INTEL READ ABSTRACTION
// ═══════════════════════════════════════════════════════

export async function getWorkloadIntelligenceService(user: AppUser): Promise<WorkloadIntelligenceDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce RBAC isolating analytical bounds securely natively 
        if (!['ADMIN', 'OPS', 'MANAGER'].includes(user.role)) {
            throw new ApiErrorResponse('Lacking Workload Execution Intelligence Authority limits.', AppErrorCodes.FORBIDDEN, 403);
        }

        // Return purely generated Repo array avoiding Node.JS double processing securely
        return await fetchWorkloadMetrics(client);
    });
}
