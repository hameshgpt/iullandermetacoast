import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateContactAttemptInput, ContactAttemptListFilters, ContactAttemptDto } from '../validators/contact-attempts';
import { insertContactAttempt, fetchContactAttemptsList } from '../repositories/contact-attempts.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { getLeadById } from '../repositories/leads.repo';
import { getClientById } from '../repositories/clients.repo';
import { enforceAgentOwnershipScope } from '../auth/scope-enforcer';

export async function createContactAttemptService(user: AppUser, payload: CreateContactAttemptInput): Promise<ContactAttemptDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce exact actor identity globally regardless of UI injections
        const repoPayload = { ...payload, user_id: user.id };
        const record = await insertContactAttempt(client, repoPayload);

        // Derive generic entity variables to dynamically pair relational updates
        const entityType = payload.lead_id ? 'LEAD' : 'CLIENT';
        const entityId = payload.lead_id || payload.client_id;

        if (entityId) {
            await writeActivity(client, user.id, entityType, entityId, 'CONTACT_ATTEMPTED', `${payload.direction} ${payload.method} log saved.`);
            // Currently, 'CONTACT_ATTEMPT' is not formally in AuditLogEntityType types given its log nature. Assuming it logs underneath parent context.
            await writeAuditLog(client, user.id, 'CONTACT_ATTEMPTED', entityType, entityId, null, record, 'UI_AGENT');
        }

        return record;
    });
}

export async function listContactAttemptsService(user: AppUser, filters: ContactAttemptListFilters) {
   return await withDbSessionContext(user, async (client) => {
        const scopedFilters: ContactAttemptListFilters = { ...filters };
        if (user.role === 'AGENT') {
            scopedFilters.agentId = user.id; // Strictly pin to their own actor logs
            if (scopedFilters.leadId) {
                const lead = await getLeadById(client, scopedFilters.leadId);
                if (!lead) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, lead.assigned_agent_id);
            } else if (scopedFilters.clientId) {
                const c = await getClientById(client, scopedFilters.clientId);
                if (!c) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, c.assigned_agent_id);
            }
        }
        return await fetchContactAttemptsList(client, scopedFilters);
   });
}
