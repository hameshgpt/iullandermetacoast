import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateContactAttemptInput, ContactAttemptListFilters, ContactAttemptDto } from '../validators/contact-attempts';
import { insertContactAttempt, fetchContactAttemptsList } from '../repositories/contact-attempts.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';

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
        return await fetchContactAttemptsList(client, filters);
   });
}
