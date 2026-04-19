import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateDocumentInput, DocumentListFilters, DocumentDto } from '../validators/documents';
import { insertDocument, fetchDocumentsList } from '../repositories/documents.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';

export async function createDocumentService(user: AppUser, payload: CreateDocumentInput): Promise<DocumentDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce exact actor identity globally linking Upload Identity
        const repoPayload = { ...payload, uploaded_by_user_id: user.id };
        const record = await insertDocument(client, repoPayload);

        // Track global blob mapping implicitly natively binding to target parent
        await writeActivity(client, user.id, payload.entity_type as any, payload.entity_id, 'DOCUMENT_UPLOADED', `Document added: ${payload.file_name}`, { documentId: record.id, mime: payload.mime_type });
        
        // Ensure absolute audit mappings track the structural entity changes dynamically referencing the internal Blob Hash Key 
        // Note: Similar to 'CONTACT_ATTEMPT', 'DOCUMENT' isn't in AuditLogEntityType explicitly, so we log it underneath parent.
        await writeAuditLog(client, user.id, 'DOCUMENT_UPLOADED', payload.entity_type as any, payload.entity_id, null, record, 'UI_AGENT');

        return record;
    });
}

import { enforceAgentOwnershipScope } from '../auth/scope-enforcer';
import { getLeadById } from '../repositories/leads.repo';
import { getClientById } from '../repositories/clients.repo';
import { getApplicationById } from '../repositories/applications.repo';
import { getPolicyById } from '../repositories/policies.repo';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function listDocumentsService(user: AppUser, filters: DocumentListFilters) {
   return await withDbSessionContext(user, async (client) => {
        const scopedFilters = { ...filters };
        
        if (user.role === 'AGENT') {
            if (!scopedFilters.entityType || !scopedFilters.entityId) {
                throw new ApiErrorResponse('Agents must specify an entity to query attached documentation natively.', AppErrorCodes.FORBIDDEN, 403);
            }

            if (scopedFilters.entityType === 'LEAD') {
                const lead = await getLeadById(client, scopedFilters.entityId);
                if (!lead) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, lead.assigned_agent_id);
            } else if (scopedFilters.entityType === 'CLIENT') {
                const c = await getClientById(client, scopedFilters.entityId);
                if (!c) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, c.assigned_agent_id);
            } else if (scopedFilters.entityType === 'APPLICATION') {
                const a = await getApplicationById(client, scopedFilters.entityId);
                if (!a) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, a.agent_id);
            } else if (scopedFilters.entityType === 'POLICY') {
                const p = await getPolicyById(client, scopedFilters.entityId);
                if (!p) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, p.agent_id);
            } else {
                 throw new ApiErrorResponse('Entity type isolated or unsupported natively.', AppErrorCodes.FORBIDDEN, 403);
            }
        }

        return await fetchDocumentsList(client, scopedFilters);
   });
}
