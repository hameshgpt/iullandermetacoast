import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateTaskInput, UpdateTaskInput, CompleteTaskInput, TaskDto, TaskListFilters } from '../validators/tasks';
import { insertTask, getTaskById, updateTask, completeTaskRecord, fetchTasksList } from '../repositories/tasks.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

// Standard execution block mimicking the Applications reference
export async function createTaskService(user: AppUser, payload: CreateTaskInput): Promise<TaskDto> {
    return await withDbSessionContext(user, async (client) => {
        let assignedTo = user.id;
        if (payload.assigned_to_user_id && payload.assigned_to_user_id !== user.id) {
             if (['MANAGER', 'ADMIN', 'OPS'].includes(user.role)) {
                 assignedTo = payload.assigned_to_user_id;
             } else {
                 throw new ApiErrorResponse('Agents cannot assign tasks to other users.', AppErrorCodes.FORBIDDEN, 403);
             }
        }

        const repoPayload = { ...payload, assigned_to_user_id: assignedTo };
        const taskRecord = await insertTask(client, repoPayload);

        await writeAuditLog(client, user.id, 'TASK_CREATED', 'TASK', taskRecord.id, null, taskRecord, 'UI_AGENT');
        
        // Write underlying relative activity map if bound
        if (taskRecord.related_entity_type && taskRecord.related_entity_id) {
             await writeActivity(client, user.id, taskRecord.related_entity_type as any, taskRecord.related_entity_id, 'TASK_CREATED', `Manual Task assigned: ${taskRecord.description}`, { taskId: taskRecord.id });
        }

        return taskRecord;
    });
}

export async function updateTaskService(user: AppUser, id: string, payload: UpdateTaskInput): Promise<TaskDto> {
    return await withDbSessionContext(user, async (client) => {
        const existingTask = await getTaskById(client, id);
        if (!existingTask) throw new ApiErrorResponse('Task not found', AppErrorCodes.NOT_FOUND, 404);

        if (existingTask.created_by_system && payload.description) {
            throw new ApiErrorResponse('Cannot modify description of System-generated tasks.', AppErrorCodes.BUSINESS_RULE_VIOLATION, 400);
        }

        const updatedTask = await updateTask(client, id, payload);
        await writeAuditLog(client, user.id, 'TASK_UPDATED', 'TASK', id, existingTask, updatedTask, 'UI_AGENT');

        return updatedTask;
    });
}

export async function completeTaskService(user: AppUser, id: string, payload: CompleteTaskInput): Promise<TaskDto> {
    return await withDbSessionContext(user, async (client) => {
        const existingTask = await getTaskById(client, id);
        if (!existingTask) throw new ApiErrorResponse('Task not found', AppErrorCodes.NOT_FOUND, 404);

        const updatedTask = await completeTaskRecord(client, id, payload.completion_notes || null);
        
        await writeAuditLog(client, user.id, 'TASK_COMPLETED', 'TASK', id, existingTask, updatedTask, 'UI_AGENT');
        
        if (updatedTask.related_entity_type && updatedTask.related_entity_id) {
            await writeActivity(client, user.id, updatedTask.related_entity_type as any, updatedTask.related_entity_id, 'TASK_COMPLETED', `Task Finished: ${updatedTask.description}`, { taskId: id, notes: payload.completion_notes });
        }

        return updatedTask;
    });
}

export async function getTaskService(user: AppUser, id: string) {
    return await withDbSessionContext(user, async (client) => {
        const result = await getTaskById(client, id);
        if (!result) throw new ApiErrorResponse('Task unresolvable or access denied.', AppErrorCodes.NOT_FOUND, 404);
        return result;
    });
}

export async function listTasksService(user: AppUser, filters: TaskListFilters) {
   return await withDbSessionContext(user, async (client) => {
        return await fetchTasksList(client, filters);
   });
}
