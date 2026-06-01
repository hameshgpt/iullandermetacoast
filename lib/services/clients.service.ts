import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateClientInput, UpdateClientInput, ClientDto, ClientListFilters } from '../validators/clients';
import { insertClient, getClientById, updateClient, fetchClientsList } from '../repositories/clients.repo';
import { encryptString } from '../security/crypto';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { getScopedAgentIds } from '../auth/scope-enforcer';

// Ensures strict decoupling: Encryption logic exclusively lives in Business Application Layer, never Repositories

export async function createClientService(user: AppUser, payload: CreateClientInput): Promise<ClientDto> {
    return await withDbSessionContext(user, async (client) => {
        // Normalization
        if (payload.email) payload.email = payload.email.toLowerCase();

        // Cryptography Boundary
        const encryptedDob = payload.date_of_birth ? encryptString(payload.date_of_birth) : null;
        
        // Ownership Enforcement
        let assignedAgentId = user.id;
        if (payload.assigned_agent_id && payload.assigned_agent_id !== user.id) {
             if (['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
                 assignedAgentId = payload.assigned_agent_id;
             } else {
                 throw new ApiErrorResponse('Agents cannot transfer client ownership.', AppErrorCodes.FORBIDDEN, 403);
             }
        }

        let hash = 0;
        const hashStr = (payload.first_name + payload.last_name + payload.phone).toLowerCase();
        for (let i = 0; i < hashStr.length; i++) { hash = ((hash << 5) - hash) + hashStr.charCodeAt(i); hash |= 0; }
        await client.query('SELECT pg_advisory_xact_lock($1)', [hash]);

        const duplicateCheck = await client.query(
            "SELECT id FROM clients WHERE first_name = $1 AND last_name = $2 AND phone = $3 AND created_at > NOW() - INTERVAL '1 minute'",
            [payload.first_name, payload.last_name, payload.phone]
        );
        if (duplicateCheck.rowCount !== null && duplicateCheck.rowCount > 0) {
            throw new ApiErrorResponse('Duplicate client submission detected.', AppErrorCodes.VALIDATION_ERROR, 409);
        }

        const repoPayload = { ...payload, assigned_agent_id: assignedAgentId, encrypted_dob: encryptedDob };
        const clientRecord = await insertClient(client, repoPayload);

        // State Automation (Lead-to-Client Transition)
        if (payload.source_lead_id) {
            await client.query(
                `UPDATE leads SET status = 'CLOSED', disposition = 'CONVERTED_TO_CLIENT', updated_at = NOW() WHERE id = $1`, 
                [payload.source_lead_id]
            );
            await writeAuditLog(client, user.id, 'LEAD_CONVERTED', 'LEAD', payload.source_lead_id, { status: 'ANY' }, { status: 'CLOSED', disposition: 'CONVERTED_TO_CLIENT' }, 'SYSTEM_AUTOMATION');
            await writeActivity(client, user.id, 'LEAD', payload.source_lead_id, 'CONVERTED_TO_CLIENT', `Lead successfully bonded to new Client Record ${clientRecord.id}`);
        }

        await writeAuditLog(client, user.id, 'CLIENT_CREATED', 'CLIENT', clientRecord.id, null, { ...clientRecord, encrypted_dob: !!encryptedDob }, 'UI_AGENT');
        await writeActivity(client, user.id, 'CLIENT', clientRecord.id, 'CREATED', `Client profile initialized.`);

        return clientRecord;
    });
}

export async function updateClientService(user: AppUser, id: string, payload: UpdateClientInput): Promise<ClientDto> {
    return await withDbSessionContext(user, async (client) => {
        const existingClient = await getClientById(client, id);
        if (!existingClient) throw new ApiErrorResponse('Client not found', AppErrorCodes.NOT_FOUND, 404);
        
        await enforceAgentOwnershipScope(client, user, existingClient.assigned_agent_id);

        const encryptedDob = payload.date_of_birth ? encryptString(payload.date_of_birth) : null;
        const repoPayload = { ...payload, encrypted_dob: encryptedDob };

        const updatedClient = await updateClient(client, id, repoPayload);

        await writeAuditLog(client, user.id, 'CLIENT_UPDATED', 'CLIENT', id, existingClient, { ...updatedClient, encrypted_dob: !!encryptedDob }, 'UI_AGENT');

        return updatedClient;
    });
}

import { enforceAgentOwnershipScope } from '../auth/scope-enforcer';

export async function getClientService(user: AppUser, id: string) {
    return await withDbSessionContext(user, async (client) => {
        const result = await getClientById(client, id);
        if (!result) throw new ApiErrorResponse('Client unresolvable or access denied.', AppErrorCodes.NOT_FOUND, 404);
        
        await enforceAgentOwnershipScope(client, user, result.assigned_agent_id);
        
        return result;
    });
}

export async function listClientsService(user: AppUser, filters: ClientListFilters) {
   return await withDbSessionContext(user, async (client) => {
        const scopedFilters: any = { ...filters };
        if (user.role === 'AGENT') {
            scopedFilters.agentId = user.id;
        } else if (user.role === 'MANAGER' || user.role === 'RECRUITER') {
            const agentIds = await getScopedAgentIds(client, user);
            if (agentIds) scopedFilters.agentIds = agentIds;
        }
        return await fetchClientsList(client, scopedFilters);
   });
}
