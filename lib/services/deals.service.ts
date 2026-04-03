import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateUnifiedDealInput } from '../validators/deals';
import { insertClient } from '../repositories/clients.repo';
import { insertApplication } from '../repositories/applications.repo';
import { encryptString } from '../security/crypto';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function createUnifiedDealService(user: AppUser, payload: CreateUnifiedDealInput) {
    return await withDbSessionContext(user, async (client) => {
        // CLIENT INSERTION
        if (payload.client.email) payload.client.email = payload.client.email.toLowerCase();
        const encryptedDob = payload.client.date_of_birth ? encryptString(payload.client.date_of_birth) : null;
        
        let assignedAgentId = user.id;
        if (payload.client.assigned_agent_id && payload.client.assigned_agent_id !== user.id) {
             if (['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
                 assignedAgentId = payload.client.assigned_agent_id;
             } else {
                 throw new ApiErrorResponse('Agents cannot transfer client ownership.', AppErrorCodes.FORBIDDEN, 403);
             }
        }

        let hash = 0;
        const hashStr = (payload.client.first_name + payload.client.last_name + payload.client.phone).toLowerCase();
        for (let i = 0; i < hashStr.length; i++) { hash = ((hash << 5) - hash) + hashStr.charCodeAt(i); hash |= 0; }
        await client.query('SELECT pg_advisory_xact_lock($1)', [hash]);

        const duplicateCheck = await client.query(
            "SELECT id FROM clients WHERE first_name = $1 AND last_name = $2 AND phone = $3 AND created_at > NOW() - INTERVAL '1 minute'",
            [payload.client.first_name, payload.client.last_name, payload.client.phone]
        );
        if (duplicateCheck.rowCount !== null && duplicateCheck.rowCount > 0) {
            throw new ApiErrorResponse('Duplicate client submission detected.', AppErrorCodes.VALIDATION_ERROR, 409);
        }

        const clientRecord = await insertClient(client, { ...payload.client, assigned_agent_id: assignedAgentId, encrypted_dob: encryptedDob });

        if (payload.client.source_lead_id) {
            await client.query(
                `UPDATE leads SET status = 'CLOSED', disposition = 'CONVERTED_TO_CLIENT', updated_at = NOW() WHERE id = $1`, 
                [payload.client.source_lead_id]
            );
            await writeAuditLog(client, user.id, 'LEAD_CONVERTED', 'LEAD', payload.client.source_lead_id, { status: 'ANY' }, { status: 'CLOSED', disposition: 'CONVERTED_TO_CLIENT' }, 'SYSTEM_AUTOMATION');
            await writeActivity(client, user.id, 'LEAD', payload.client.source_lead_id, 'CONVERTED_TO_CLIENT', `Lead successfully bonded to new Client Record ${clientRecord.id}`);
        }

        await writeAuditLog(client, user.id, 'CLIENT_CREATED', 'CLIENT', clientRecord.id, null, { ...clientRecord, encrypted_dob: !!encryptedDob }, 'UI_AGENT');
        await writeActivity(client, user.id, 'CLIENT', clientRecord.id, 'CREATED', `Client profile initialized from Unified Deal Flow.`);

        // APPLICATION INSERTION
        let appRecord = null;
        if (payload.application) {
            const annualPremium = payload.application.monthly_premium * 12;
            const existingAnnualPremium = payload.application.existing_monthly_premium ? payload.application.existing_monthly_premium * 12 : undefined;
            
            appRecord = await insertApplication(client, { 
                ...payload.application, 
                client_id: clientRecord.id,
                assigned_agent_id: assignedAgentId,
                annual_premium: annualPremium,
                existing_annual_premium: existingAnnualPremium,
                is_eligible_for_ranking: payload.application.payment_timing === 'PAID_TODAY',
                submission_date: new Date().toISOString()
            });

            await writeAuditLog(client, user.id, 'APPLICATION_CREATED', 'APPLICATION', appRecord.id, null, appRecord, 'UI_AGENT');
            await writeActivity(client, user.id, 'CLIENT', clientRecord.id, 'DEAL_ATTACHED', `New ${appRecord.product_type} deal instantiated for ${appRecord.monthly_premium}/mo.`);
        }

        return { client: clientRecord, application: appRecord };
    });
}
