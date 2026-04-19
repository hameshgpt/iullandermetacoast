import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateLeadInput, LeadListFilters } from '../validators/leads';
import { insertLead, getLeadById, fetchLeadsList } from '../repositories/leads.repo';
import { writeAuditLog } from '../audit/write-audit-log';
import { AppErrorCodes, ApiErrorResponse } from '../validators/shared';

// Note: Crypto/Encryption boundaries happen HERE before Repository execution.

export async function createLeadService(user: AppUser, payload: CreateLeadInput) {
    return await withDbSessionContext(user, async (client) => {
        // Enforce business rules
        if (payload.email) payload.email = payload.email.toLowerCase();
        
        // Repositories execute raw SQL
        const lead = await insertLead(client, payload);
        
        // Audit log in the exact same transaction, rolling back if failed
        await writeAuditLog(client, user.id, 'LEAD_CREATED', 'LEAD', lead.id, null, lead, 'UI_AGENT');
        
        return lead;
    });
}

import { enforceAgentOwnershipScope } from '../auth/scope-enforcer';

export async function getLeadService(user: AppUser, id: string) {
    return await withDbSessionContext(user, async (client) => {
        const lead = await getLeadById(client, id);
        if (!lead) throw new ApiErrorResponse('Lead unresolvable or access denied.', AppErrorCodes.NOT_FOUND, 404);
        
        await enforceAgentOwnershipScope(client, user, lead.assigned_agent_id);
        
        return lead;
    });
}

export async function listLeadsService(user: AppUser, filters: LeadListFilters) {
   return await withDbSessionContext(user, async (client) => {
        const scopedFilters: LeadListFilters = { ...filters };
        if (user.role === 'AGENT') {
            scopedFilters.agentId = user.id;
        }
        return await fetchLeadsList(client, scopedFilters);
   });
}
