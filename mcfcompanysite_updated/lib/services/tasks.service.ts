import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateTaskInput, UpdateTaskStatusInput, AssignTaskInput, TaskDto } from '../validators/tasks';
import { insertTask, updateTaskStatus, updateTaskAssignee, getTaskById, fetchAllRelevantTasks } from '../repositories/tasks.repo';
import { writeAuditLog } from '../audit/write-audit-log';
import { dispatchNotification } from './notifications.service';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { fetchPacingMetrics } from '../repositories/pacing.repo';

// ═══════════════════════════════════════════════════════
// CREATE TASK
// ═══════════════════════════════════════════════════════
export async function createTaskService(user: AppUser, payload: CreateTaskInput): Promise<TaskDto> {
    return await withDbSessionContext(user, async (client) => {
        // Enforce RBAC specifically isolating bounds 
        if (!['ADMIN', 'OPS', 'MANAGER'].includes(user.role)) {
            throw new ApiErrorResponse('You do not possess bounds validating Task Operations', AppErrorCodes.FORBIDDEN, 403);
        }

        const task = await insertTask(client, user.id, payload);

        // Core Requirement: Write native Audit Log specifically protecting Task generation
        await writeAuditLog(
            client,
            user.id,
            'TASK_CREATED',
            task.linked_entity_type || 'TASK',
            task.linked_entity_id || task.id,
            null,
            { task_id: task.id, type: task.task_type, assigned_to: task.assigned_to_user_id },
            'UI_ADMIN'
        );

        // Core Requirement: Dispatch passive notifications accurately
        if (task.assigned_to_user_id && task.assigned_to_user_id !== user.id) {
            await dispatchNotification(client, {
                user_id: task.assigned_to_user_id,
                category: 'OPERATIONAL',
                signal: 'TASK_ASSIGNED',
                title: 'Task Assignment Authorized',
                message: `You have been uniquely assigned: ${task.title}`,
                link_target: `/admin/tasks`,
                idempotency_key: `TASK_ASSIGN:${task.id}:${task.assigned_to_user_id}`
            });
        }

        return task;
    });
}

// ═══════════════════════════════════════════════════════
// UPDATE TASK STATUS (OPEN, IN_PROGRESS, DONE)
// ═══════════════════════════════════════════════════════
export async function updateTaskStatusService(user: AppUser, taskId: string, payload: UpdateTaskStatusInput): Promise<TaskDto> {
    return await withDbSessionContext(user, async (client) => {
        const existing = await getTaskById(client, taskId);
        if (!existing) throw new ApiErrorResponse('Task missing', AppErrorCodes.NOT_FOUND, 404);

        // RBAC Constraints: Who can update? The assignee, or Admin/Ops
        const canUpdate = ['ADMIN', 'OPS'].includes(user.role) || existing.assigned_to_user_id === user.id;
        if (!canUpdate) throw new ApiErrorResponse('Lacking assignment or operational context to fulfill task', AppErrorCodes.FORBIDDEN, 403);

        const updated = await updateTaskStatus(client, taskId, payload.status);

        // Audit Trail explicitly
        await writeAuditLog(
            client, user.id, 'TASK_STATUS_CHANGED',
            existing.linked_entity_type || 'TASK',
            existing.linked_entity_id || existing.id,
            { status: existing.status },
            { status: updated.status },
            'UI_ADMIN'
        );

        // Passive Completion distribution mapping
        if (payload.status === 'DONE' && updated.created_by_user_id !== user.id) {
            await dispatchNotification(client, {
                user_id: updated.created_by_user_id,
                category: 'MANAGEMENT',
                signal: 'TASK_COMPLETED',
                title: 'Delegated Task Completed',
                message: `Assigned task "${updated.title}" has been successfully mapped DONE.`,
                link_target: `/admin/tasks`,
                idempotency_key: `TASK_DONE:${updated.id}:${updated.completed_at}`
            });
        }

        return updated;
    });
}

// ═══════════════════════════════════════════════════════
// ASSIGN TASK
// ═══════════════════════════════════════════════════════
export async function assignTaskService(user: AppUser, taskId: string, payload: AssignTaskInput): Promise<TaskDto> {
    return await withDbSessionContext(user, async (client) => {
        const existing = await getTaskById(client, taskId);
        if (!existing) throw new ApiErrorResponse('Task unresolvable', AppErrorCodes.NOT_FOUND, 404);
        
        if (!['ADMIN', 'OPS', 'MANAGER'].includes(user.role)) {
            throw new ApiErrorResponse('Lacking re-assignment authority', AppErrorCodes.FORBIDDEN, 403);
        }

        const updated = await updateTaskAssignee(client, taskId, payload.assigned_to_user_id);

        await writeAuditLog(
            client, user.id, 'TASK_ASSIGNED',
            existing.linked_entity_type || 'TASK',
            existing.linked_entity_id || existing.id,
            { assigned_to_user_id: existing.assigned_to_user_id },
            { assigned_to_user_id: updated.assigned_to_user_id },
            'UI_ADMIN'
        );

        if (updated.assigned_to_user_id && updated.assigned_to_user_id !== existing.assigned_to_user_id) {
            await dispatchNotification(client, {
                user_id: updated.assigned_to_user_id,
                category: 'OPERATIONAL',
                signal: 'TASK_ASSIGNED',
                title: 'Operational Task Assigned',
                message: `You have been allocated command of: ${updated.title}`,
                link_target: `/admin/tasks`,
                idempotency_key: `TASK_ASSIGN:${updated.id}:${updated.assigned_to_user_id}:${Date.now()}`
            });
        }

        return updated;
    });
}

// ═══════════════════════════════════════════════════════
// LIST ALL RELEVANT TASKS
// ═══════════════════════════════════════════════════════
export async function listTasksService(user: AppUser, assigneeId?: string | null, filters?: any): Promise<TaskDto[]> {
    return await withDbSessionContext(user, async (client) => {
        return await fetchAllRelevantTasks(client, user.id, user.role, assigneeId, filters);
    });
}

// ═══════════════════════════════════════════════════════
// GET TASK WITH WORKSPACE CONTEXT (READ-ONLY)
// ═══════════════════════════════════════════════════════
export async function getTaskWithContextService(user: AppUser, taskId: string): Promise<any> {
    return await withDbSessionContext(user, async (client) => {
        
        // 1. Core Task
        const task = await getTaskById(client, taskId);
        if (!task) throw new ApiErrorResponse('Task missing', AppErrorCodes.NOT_FOUND, 404);

        // RBAC Check
        const isManagement = ['ADMIN', 'OPS', 'MANAGER'].includes(user.role);
        if (!isManagement && task.assigned_to_user_id !== user.id) {
            throw new ApiErrorResponse('Not authorized to access workspace', AppErrorCodes.FORBIDDEN, 403);
        }

        let context: any = null;

        // 2. Map Read-Only Context
        if (task.linked_entity_type === 'POLICY_COMMISSION' && task.linked_entity_id) {
            const { rows } = await client.query(`
                SELECT pc.id, pc.comp_status, pc.review_reason, pc.mapped_premium, 
                       p.carrier_name, p.primary_agent_id
                FROM policy_commissions pc
                LEFT JOIN policies p ON pc.policy_id = p.id
                WHERE pc.id = $1
            `, [task.linked_entity_id]);
            context = rows[0] || null;
        } 
        else if ((task.linked_entity_type === 'MANAGER_SIGNAL' || task.linked_entity_type === 'USER') && task.linked_entity_id) {
            // Re-use core pacing layer identically mapping single target
            const metrics = await fetchPacingMetrics(client, { targetUserId: task.linked_entity_id });
            context = metrics.agentPacing[0] || null;
        }

        // 3. Extract Audit History mapping entity streams natively
        const { rows: history } = await client.query(`
            SELECT a.*, u.first_name, u.last_name 
            FROM audit_logs a
            LEFT JOIN users u ON a.user_id = u.id
            WHERE (a.entity_type = 'TASK' AND a.entity_id = $1)
               OR (a.entity_type = $2 AND a.entity_id = $3)
            ORDER BY a.created_at DESC
            LIMIT 50
        `, [task.id, task.linked_entity_type, task.linked_entity_id]);

        return {
            task,
            context,
            history
        };
    });
}

// ═══════════════════════════════════════════════════════
// BULK TASK OPERATIONS
// ═══════════════════════════════════════════════════════

export async function bulkCreateTasksService(user: AppUser, payloads: CreateTaskInput[]): Promise<TaskDto[]> {
    const results: TaskDto[] = [];
    for (const payload of payloads) {
        results.push(await createTaskService(user, payload));
    }
    return results;
}

export async function bulkUpdateTaskStatusService(user: AppUser, taskIds: string[], payload: UpdateTaskStatusInput): Promise<TaskDto[]> {
    const results: TaskDto[] = [];
    for (const id of taskIds) {
        results.push(await updateTaskStatusService(user, id, payload));
    }
    return results;
}

export async function bulkAssignTasksService(user: AppUser, taskIds: string[], payload: AssignTaskInput): Promise<TaskDto[]> {
    const results: TaskDto[] = [];
    for (const id of taskIds) {
        results.push(await assignTaskService(user, id, payload));
    }
    return results;
}
