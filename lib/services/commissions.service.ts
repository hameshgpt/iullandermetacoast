import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { UpdateCommissionInput, CommissionListFilters, CommissionDto, scrubCommissionForAgent } from '../validators/commissions';
import { updateCommission, getCommissionById, fetchCommissionsList } from '../repositories/commissions.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { decryptString } from '../security/crypto';
import { getScopedAgentIds } from '../auth/scope-enforcer';

export async function updateCommissionService(user: AppUser, id: string, payload: UpdateCommissionInput): Promise<CommissionDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce RBAC: ADMIN and OPS can mutate commission rows
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            throw new ApiErrorResponse('Only operational staff can manipulate financial commission limits natively.', AppErrorCodes.FORBIDDEN, 403);
        }

        const existingCommission = await getCommissionById(client, id);
        if (!existingCommission) throw new ApiErrorResponse('Commission bound not found.', AppErrorCodes.NOT_FOUND, 404);

        // Default commission_source to MANUAL_FINANCE_OVERRIDE for manual UI changes
        // unless the caller explicitly provides a source (e.g., CARRIER_STATEMENT_IMPORTED from statement apply)
        const effectivePayload = {
            ...payload,
            commission_source: payload.commission_source || 'MANUAL_FINANCE_OVERRIDE' as const
        };

        const updatedCommission = await updateCommission(client, id, effectivePayload);

        await writeAuditLog(client, user.id, 'COMMISSION_UPDATED', 'COMMISSION', id, existingCommission, updatedCommission, 'UI_ADMIN');
        
        // Write underlying activity into the correlated Policy
        if (payload.status || payload.paid_commission !== undefined) {
             await writeActivity(client, user.id, 'POLICY', existingCommission.policy_id, 'COMMISSION_UPDATED', `Commission status adjusted: ${payload.status || 'Payment logged'}`);
        }

        return updatedCommission;
    });
}

export async function listCommissionsService(user: AppUser, filters: CommissionListFilters) {
   return await withDbSessionContext(user, async (client) => {
       const scopedFilters: any = { ...filters };
       if (user.role === 'AGENT') {
           scopedFilters.agentId = user.id;
       } else if (user.role === 'MANAGER' || user.role === 'RECRUITER') {
           const agentIds = await getScopedAgentIds(client, user);
           if (agentIds) scopedFilters.agentIds = agentIds;
       }

       const results = await fetchCommissionsList(client, scopedFilters);
       
       if (!['ADMIN', 'OPS'].includes(user.role)) {
           results.items = results.items.map(item => scrubCommissionForAgent(item) as CommissionDto);
       } else {
           // Decrypt policy numbers securely server-side for Admin access
           results.items = results.items.map(item => {
               if (item.policy_number) {
                   try {
                       const decrypted = decryptString(item.policy_number);
                       item.policy_number = decrypted;
                   } catch (e) {
                        // gracefully leave as-is if parsing fails
                   }
               }
               return item;
           });
       }
       
       return results;
   });
}
