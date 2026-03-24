import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateApplicationInput, UpdateApplicationInput, ApplicationDto, ApplicationListFilters } from '../validators/applications';
import { insertApplication, getApplicationById, updateApplication, fetchApplicationsList } from '../repositories/applications.repo';
import { hasOpenUnderwritingTask, createSystemTask, cancelUnderwritingTasks } from '../repositories/tasks.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { checkAndUnlockAchievements } from './achievements.service';
import { checkAndUnlockRecords } from './records.service';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function createApplicationService(user: AppUser, payload: CreateApplicationInput & { requested_agent_id?: string }): Promise<ApplicationDto> {
    const result = await withDbSessionContext(user, async (client) => {
        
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

        if (appRecord.referred_to_underwriting) {
            await enforceUnderwritingReferralRule(client, user, appRecord);
        }

        return appRecord;
    });

    // Asynchronously trigger achievement calculations safely decoupling from core HTTP latency
    checkAndUnlockAchievements(result.agent_id).catch(e => console.error('Achievement evaluation failed:', e));
    checkAndUnlockRecords(result.agent_id).catch(e => console.error('Records evaluation failed:', e));

    return result;
}

export async function updateApplicationService(user: AppUser, id: string, payload: UpdateApplicationInput): Promise<ApplicationDto> {
    const result = await withDbSessionContext(user, async (client) => {
        const existingApp = await getApplicationById(client, id);
        if (!existingApp) throw new ApiErrorResponse('Application not found', AppErrorCodes.NOT_FOUND, 404);

        const updatedApp = await updateApplication(client, id, payload);

        await writeAuditLog(client, user.id, 'APPLICATION_UPDATED', 'APPLICATION', id, existingApp, updatedApp, 'UI_AGENT');

        // Execute explicit State transition automation
        if (payload.referred_to_underwriting === true && existingApp.referred_to_underwriting === false) {
             await enforceUnderwritingReferralRule(client, user, updatedApp);
        } else if (payload.referred_to_underwriting === false && existingApp.referred_to_underwriting === true) {
             const canceledCount = await cancelUnderwritingTasks(client, id);
             if (canceledCount > 0) {
                 await writeAuditLog(client, user.id, 'TASK_CANCELLED_AUTOMATICALLY', 'APPLICATION', id, { status: 'OPEN' }, { status: 'CANCELLED' }, 'SYSTEM_AUTOMATION');
                 await writeActivity(client, user.id, 'APPLICATION', id, 'UNDERWRITING_CANCELLED', 'Application manually pulled out from underwriting review; related tasks cancelled.');
             }
        }

        return updatedApp;
    });

    // Asynchronously trigger achievement calculations 
    checkAndUnlockAchievements(result.agent_id).catch(e => console.error('Achievement evaluation failed:', e));
    checkAndUnlockRecords(result.agent_id).catch(e => console.error('Records evaluation failed:', e));

    return result;
}

async function enforceUnderwritingReferralRule(client: any, user: AppUser, appRecord: ApplicationDto) {
    const hasExistingTask = await hasOpenUnderwritingTask(client, appRecord.id);
    
    if (!hasExistingTask) {
        // Universal UTC ISO source instead of App Sever clock assumption
        const { rows } = await client.query(`SELECT (NOW() + INTERVAL '48 hours') as due_date_utc`);
        const dueDateUtc = rows[0].due_date_utc.toISOString();

        const createdTask = await createSystemTask(client, {
            assigned_to_user_id: appRecord.agent_id,
            related_entity_type: 'APPLICATION',
            related_entity_id: appRecord.id,
            priority: 'HIGH',
            description: 'Follow up on underwriting review and update application/policy status',
            due_date: dueDateUtc,
            origin: 'UNDERWRITING_REFERRAL'
        });

        await writeAuditLog(client, user.id, 'TASK_CREATED_AUTOMATICALLY', 'TASK', createdTask.id, null, createdTask, 'SYSTEM_AUTOMATION');
        await writeActivity(client, user.id, 'APPLICATION', appRecord.id, 'REFERRED_TO_UNDERWRITING', 'Application submitted to carrier underwriting logic.', { taskId: createdTask.id });
    }
}

export async function listApplicationsService(user: AppUser, filters: ApplicationListFilters) {
   return await withDbSessionContext(user, async (client) => {
        // RLS natively applied globally in the repo via AppUser, just pass it through
        return await fetchApplicationsList(client, user, filters);
   });
}
