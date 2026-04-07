import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { UpdateCommissionInput, CommissionListFilters, CommissionDto, scrubCommissionForAgent } from '../validators/commissions';
import { updateCommission, getCommissionById, fetchCommissionsList } from '../repositories/commissions.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function updateCommissionService(user: AppUser, id: string, payload: UpdateCommissionInput): Promise<CommissionDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce RBAC natively defensively ensuring Ops/Admin isolation globally despite valid API scopes
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            throw new ApiErrorResponse('Only operational staff can manipulate financial commission limits natively.', AppErrorCodes.FORBIDDEN, 403);
        }

        const existingCommission = await getCommissionById(client, id);
        if (!existingCommission) throw new ApiErrorResponse('Commission bound not found.', AppErrorCodes.NOT_FOUND, 404);

        const updatedCommission = await updateCommission(client, id, payload);

        await writeAuditLog(client, user.id, 'COMMISSION_UPDATED', 'COMMISSION', id, existingCommission, updatedCommission, 'UI_ADMIN');
        
        // Write underlying activity into the correlated Policy
        if (payload.status || payload.paid_commission !== undefined) {
             await writeActivity(client, user.id, 'POLICY', existingCommission.policy_id, 'COMMISSION_UPDATED', `Commission status adjusted: ${payload.status || 'Payment logged'}`);
        }

        return updatedCommission;
    });
}

export async function listCommissionsService(user: AppUser, filters: CommissionListFilters) {
   // AGENT role: strict isolation — they can ONLY see their own commissions
   const scopedFilters = user.role === 'AGENT'
       ? { ...filters, agentId: user.id }
       : filters;

   return await withDbSessionContext(user, async (client) => {
        const results = await fetchCommissionsList(client, scopedFilters);
        
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            results.items = results.items.map(item => scrubCommissionForAgent(item) as CommissionDto);
        }
        
        return results;
   });
}
