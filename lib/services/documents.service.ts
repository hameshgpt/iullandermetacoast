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

export async function listDocumentsService(user: AppUser, filters: DocumentListFilters) {
   return await withDbSessionContext(user, async (client) => {
        return await fetchDocumentsList(client, filters);
   });
}
