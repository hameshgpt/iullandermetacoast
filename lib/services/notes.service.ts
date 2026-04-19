import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateNoteInput, UpdateNoteInput, NoteListFilters, NoteDto } from '../validators/notes';
import { insertNote, updateNote, getNoteById, fetchNotesList } from '../repositories/notes.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { getLeadById } from '../repositories/leads.repo';
import { getClientById } from '../repositories/clients.repo';
import { enforceAgentOwnershipScope } from '../auth/scope-enforcer';

// Ensures absolute rule confirmation BEFORE db layer
function enforceManagementVisibilityRule(user: AppUser, visibility?: string) {
    if (visibility === 'MANAGEMENT_ONLY' && user.role === 'AGENT') {
        throw new ApiErrorResponse('Agents cannot orchestrate MANAGEMENT_ONLY visibility flags.', AppErrorCodes.FORBIDDEN, 403);
    }
}

export async function createNoteService(user: AppUser, payload: CreateNoteInput): Promise<NoteDto> {
    return await withDbSessionContext(user, async (client) => {
        // Confirm backend restriction mapping directly mirroring the RLS rule logic.
        enforceManagementVisibilityRule(user, payload.visibility);

        const repoPayload = { ...payload, author_user_id: user.id };
        const record = await insertNote(client, repoPayload);

        // Activity tracks note appending globally onto the target workflow
        await writeActivity(client, user.id, payload.entity_type as any, payload.entity_id, 'NOTE_ADDED', `Note appended to record.`);
        await writeAuditLog(client, user.id, 'NOTE_CREATED', payload.entity_type as any, payload.entity_id, null, record, 'UI_AGENT');
        
        return record;
    });
}

export async function updateNoteService(user: AppUser, id: string, payload: UpdateNoteInput): Promise<NoteDto> {
    return await withDbSessionContext(user, async (client) => {
        const existingNote = await getNoteById(client, id);
        if (!existingNote) throw new ApiErrorResponse('Note unresolvable or access denied.', AppErrorCodes.NOT_FOUND, 404);

        if (existingNote.author_user_id !== user.id && !['MANAGER', 'ADMIN'].includes(user.role)) {
            throw new ApiErrorResponse('You can only update your own notes.', AppErrorCodes.FORBIDDEN, 403);
        }

        enforceManagementVisibilityRule(user, payload.visibility || existingNote.visibility);

        const updatedNote = await updateNote(client, id, payload);
        await writeAuditLog(client, user.id, 'NOTE_UPDATED', existingNote.entity_type as any, existingNote.entity_id, existingNote, updatedNote, 'UI_AGENT');
        return updatedNote;
    });
}

export async function listNotesService(user: AppUser, filters: NoteListFilters) {
   return await withDbSessionContext(user, async (client) => {
        let restrictManagementVisibility = false;
        if (user.role === 'AGENT') {
            restrictManagementVisibility = true;
            filters.authorUserId = user.id; // Strictly restrict default floating queries to their own notes
            if (filters.entityType === 'LEAD') {
                const lead = await getLeadById(client, filters.entityId);
                if (!lead) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, lead.assigned_agent_id);
            } else if (filters.entityType === 'CLIENT') {
                const c = await getClientById(client, filters.entityId);
                if (!c) throw new ApiErrorResponse('Entity isolated.', AppErrorCodes.NOT_FOUND, 404);
                await enforceAgentOwnershipScope(client, user, c.assigned_agent_id);
            }
        }
        return await fetchNotesList(client, filters, restrictManagementVisibility);
   });
}
