import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateApplicationInput, UpdateApplicationInput, ApplicationDto } from '../validators/applications';
import { insertApplication, getApplicationById, updateApplication } from '../repositories/applications.repo';
import { hasOpenUnderwritingTask, createSystemTask, cancelUnderwritingTasks } from '../repositories/tasks.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

export async function createApplicationService(user: AppUser, payload: CreateApplicationInput & { requested_agent_id?: string }): Promise<ApplicationDto> {
    return await withDbSessionContext(user, async (client) => {
        
        // Strict Agent Ownership Rules
        let assignedAgentId = user.id; // AGENT default
        if (payload.requested_agent_id && payload.requested_agent_id !== user.id) {
             if (['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
                 assignedAgentId = payload.requested_agent_id;
             } else {
                 throw new ApiErrorResponse('Agents cannot assign applications to other users.', AppErrorCodes.FORBIDDEN, 403);
             }
        }

        const repoPayload = { ...payload, assigned_agent_id: assignedAgentId };
        const appRecord = await insertApplication(client, repoPayload);

        await writeAuditLog(client, user.id, 'APPLICATION_CREATED', 'APPLICATION', appRecord.id, null, appRecord, 'UI_AGENT');
        await writeActivity(client, user.id, 'APPLICATION', appRecord.id, 'CREATED', 'Application generated and synchronized.');

        if (appRecord.referred_to_underwriting) {
            await enforceUnderwritingReferralRule(client, user, appRecord);
        }

        return appRecord;
    });
}

export async function updateApplicationService(user: AppUser, id: string, payload: UpdateApplicationInput): Promise<ApplicationDto> {
    return await withDbSessionContext(user, async (client) => {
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
