import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateApplicationInput, UpdateApplicationInput, ApplicationDto, ApplicationListFilters } from '../validators/applications';
import { insertApplication, getApplicationById, updateApplication, fetchApplicationsList } from '../repositories/applications.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { checkAndUnlockAchievements } from './achievements.service';
import { checkAndUnlockRecords } from './records.service';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function createApplicationService(user: AppUser, payload: CreateApplicationInput & { requested_agent_id?: string }): Promise<ApplicationDto> {
    const result = await withDbSessionContext(user, async (client) => {
        
        // Strict Carrier Validation
        const carrierIds = [payload.carrier_id];
        if (payload.previous_carrier_id) carrierIds.push(payload.previous_carrier_id);
        
        const carrierCheck = await client.query(`SELECT id, classification FROM carriers WHERE id = ANY($1)`, [carrierIds]);
        
        const writingCarrier = carrierCheck.rows.find(r => r.id === payload.carrier_id);
        if (!writingCarrier || writingCarrier.classification !== 'agency_writing') {
            throw new ApiErrorResponse('Writing Carrier must be an Agency Writing carrier natively.', AppErrorCodes.VALIDATION_ERROR, 400);
        }
        
        if (payload.previous_carrier_id) {
            const prevCarrier = carrierCheck.rows.find(r => r.id === payload.previous_carrier_id);
            if (!prevCarrier || prevCarrier.classification !== 'intercept_target') {
                throw new ApiErrorResponse('Previous Carrier must be an Intercept Target carrier natively.', AppErrorCodes.VALIDATION_ERROR, 400);
            }
        }

        // Strict Agent Ownership Rules
        let assignedAgentId = user.id; // AGENT default
        if (payload.requested_agent_id && payload.requested_agent_id !== user.id) {
             if (['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
                 assignedAgentId = payload.requested_agent_id;
             } else {
                 throw new ApiErrorResponse('Agents cannot assign applications to other users.', AppErrorCodes.FORBIDDEN, 403);
             }
        }

        // Strict Computational Overrides enforcing Monthly -> Annual bounds natively
        const annualPremium = payload.monthly_premium * 12;
        const existingAnnualPremium = payload.existing_monthly_premium ? (payload.existing_monthly_premium * 12) : undefined;

        const repoPayload = { 
            ...payload, 
            assigned_agent_id: assignedAgentId,
            annual_premium: annualPremium,
            existing_annual_premium: existingAnnualPremium,
            is_eligible_for_ranking: payload.payment_timing === 'PAID_TODAY'
        };
        const appRecord = await insertApplication(client, repoPayload);

        await writeAuditLog(client, user.id, 'APPLICATION_CREATED', 'APPLICATION', appRecord.id, null, appRecord, 'UI_AGENT');
        await writeActivity(client, user.id, 'APPLICATION', appRecord.id, 'CREATED', 'Application generated and synchronized.');

        return appRecord;
    });

    // Asynchronously trigger achievement calculations safely decoupling from core HTTP latency
    checkAndUnlockAchievements(result.agent_id).catch(e => console.error('Achievement evaluation failed:', e));
    checkAndUnlockRecords(result.agent_id).catch(e => console.error('Records evaluation failed:', e));

    return result;
}

export async function updateApplicationService(user: AppUser, id: string, payload: UpdateApplicationInput): Promise<ApplicationDto> {
    const { updatedApp, existingApp } = await withDbSessionContext(user, async (client) => {
        const existingApp = await getApplicationById(client, id);
        if (!existingApp) throw new ApiErrorResponse('Application not found', AppErrorCodes.NOT_FOUND, 404);
        
        await enforceAgentOwnershipScope(client, user, existingApp.agent_id);

        const updatedApp = await updateApplication(client, id, payload);

        await writeAuditLog(client, user.id, 'APPLICATION_UPDATED', 'APPLICATION', id, existingApp, updatedApp, 'UI_AGENT');

        return { updatedApp, existingApp };
    });

    // Asynchronously trigger achievement calculations 
    checkAndUnlockAchievements(updatedApp.agent_id).catch(e => console.error('Achievement evaluation failed:', e));
    checkAndUnlockRecords(updatedApp.agent_id).catch(e => console.error('Records evaluation failed:', e));

    // Post-commit Automation Trigger
    import('./automation.service').then(({ evaluateAndExecuteTrigger }) => {
        evaluateAndExecuteTrigger({
            trigger_type: 'APPLICATION_STATUS_CHANGED',
            entity_type: 'APPLICATION',
            entity_id: updatedApp.id,
            organization_id: user.organization_id!,
            actor_id: user.id,
            current_state: updatedApp,
            previous_state: existingApp
        }).catch(e => console.error('Automation Hook Failed:', e));
    });

    return updatedApp;
}



import { enforceAgentOwnershipScope } from '../auth/scope-enforcer';

export async function getApplicationService(user: AppUser, id: string): Promise<ApplicationDto> {
    return await withDbSessionContext(user, async (client) => {
        const result = await getApplicationById(client, id);
        if (!result) throw new ApiErrorResponse('Application unresolvable or access denied.', AppErrorCodes.NOT_FOUND, 404);
        
        await enforceAgentOwnershipScope(client, user, result.agent_id);
        
        return result;
    });
}

export async function listApplicationsService(user: AppUser, filters: ApplicationListFilters) {
   return await withDbSessionContext(user, async (client) => {
        const scopedFilters: ApplicationListFilters = { ...filters };
        if (user.role === 'AGENT') {
            scopedFilters.agentId = user.id;
        }
        
        // RLS natively applied globally in the repo via AppUser, just pass it through
        return await fetchApplicationsList(client, user, scopedFilters);
   });
}
