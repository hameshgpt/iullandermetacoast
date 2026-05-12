import { pool } from '../db/pool';
import { PoolClient } from 'pg';
import { dispatchNotification } from './notifications.service';

export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'DISMISSED' | 'OVERDUE' | 'ESCALATED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskSource = 'MANUAL' | 'AUTO_SCAN' | 'WORKFLOW_TRIGGER';
export type TaskEventType = 'CREATED' | 'ASSIGNED' | 'REASSIGNED' | 'COMPLETED' | 'REOPENED' | 'ESCALATED' | 'DISMISSED' | 'UPDATED';

export interface CreateTaskParams {
    organization_id: string;
    assigned_user_id?: string | null;
    assigned_role_hint?: string | null;
    created_by_user_id?: string | null;
    source: TaskSource;
    task_type: string;
    priority: TaskPriority;
    due_at?: string | null;
    related_entity_type?: string | null;
    related_entity_id?: string | null;
    title: string;
    description?: string | null;
}

export async function createTask(params: CreateTaskParams, actorId?: string | null, injectedClient?: PoolClient) {
    const client = injectedClient || await pool.connect();
    try {
        if (!injectedClient) await client.query('BEGIN');

        // 1. Deduplication Check
        if (params.related_entity_type && params.related_entity_id) {
            const { rows: existing } = await client.query(`
                SELECT id, status, priority FROM tasks 
                WHERE organization_id = $1 
                  AND task_type = $2 
                  AND related_entity_type = $3 
                  AND related_entity_id = $4
                  AND status IN ('OPEN', 'IN_PROGRESS', 'ESCALATED', 'OVERDUE')
                FOR UPDATE
            `, [params.organization_id, params.task_type, params.related_entity_type, params.related_entity_id]);

            if (existing.length > 0) {
                const task = existing[0];
                // Update or Escalate existing instead of creating duplicate
                if (params.priority === 'CRITICAL' && task.priority !== 'CRITICAL') {
                    // Escalate the existing task
                    await client.query(`UPDATE tasks SET priority = 'CRITICAL', status = 'ESCALATED', escalated_at = NOW(), updated_at = NOW() WHERE id = $1`, [task.id]);
                    await client.query(`
                        INSERT INTO task_events (task_id, actor_user_id, event_type, payload)
                        VALUES ($1, $2, 'ESCALATED', $3)
                    `, [task.id, actorId || params.created_by_user_id, { reason: 'System scan escalated priority to CRITICAL based on SLA' }]);
                }
                if (!injectedClient) await client.query('COMMIT');
                return { action: 'DEDUPED', taskId: task.id };
            }
        }

        // 2. Insert Task (with Race Condition Safety)
        await client.query('SAVEPOINT before_insert_task');
        let newTask;
        try {
            const { rows } = await client.query(`
                INSERT INTO tasks (
                    organization_id, assigned_user_id, assigned_role_hint, created_by_user_id, 
                    source, task_type, status, priority, due_at, 
                    related_entity_type, related_entity_id, title, description
                ) VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', $7, $8, $9, $10, $11, $12)
                RETURNING *
            `, [
                params.organization_id, params.assigned_user_id || null, params.assigned_role_hint || null, params.created_by_user_id || null,
                params.source, params.task_type, params.priority, params.due_at || null,
                params.related_entity_type || null, params.related_entity_id || null, params.title, params.description || null
            ]);
            newTask = rows[0];
        } catch (e: any) {
            if (e.code === '23505') { // Unique constraint violation (Race condition dedupe)
                await client.query('ROLLBACK TO SAVEPOINT before_insert_task');
                if (!injectedClient) await client.query('COMMIT');
                return { action: 'DEDUPED' };
            }
            throw e;
        }

        // 3. Insert Event
        await client.query(`
            INSERT INTO task_events (task_id, actor_user_id, event_type, payload)
            VALUES ($1, $2, 'CREATED', $3)
        `, [newTask.id, actorId || params.created_by_user_id, { source: params.source, priority: params.priority }]);

        // 4. Notifications
        if (params.assigned_user_id) {
            await dispatchNotification(null, {
                user_id: params.assigned_user_id,
                title: 'New Task Assigned',
                message: `You have been assigned a ${params.priority} priority task: ${params.title}`,
                category: 'OPERATIONAL',
                signal: 'TASK_ASSIGNED',
                link_target: `/agent/tasks`,
                idempotency_key: `TASK_ASSIGN_${newTask.id}_${params.assigned_user_id}`
            });
        }

        if (!injectedClient) await client.query('COMMIT');
        return { action: 'CREATED', task: newTask };
    } catch (e) {
        if (!injectedClient) await client.query('ROLLBACK');
        throw e;
    } finally {
        if (!injectedClient) client.release();
    }
}

export async function updateTaskStatus(taskId: string, newStatus: TaskStatus, actorId: string, note?: string, injectedClient?: PoolClient) {
    const client = injectedClient || await pool.connect();
    try {
        if (!injectedClient) await client.query('BEGIN');
        
        let updateCols = `status = $1, updated_at = NOW()`;
        const params: any[] = [newStatus, taskId];
        let paramIdx = 3;

        if (newStatus === 'COMPLETED') updateCols += `, completed_at = NOW()`;
        if (newStatus === 'DISMISSED') updateCols += `, dismissed_at = NOW()`;
        if (newStatus === 'ESCALATED') updateCols += `, escalated_at = NOW(), priority = 'CRITICAL'`;

        const { rows: oldRows } = await client.query(`SELECT status FROM tasks WHERE id = $1`, [taskId]);
        if (!oldRows.length) throw new Error('Task not found');
        const oldStatus = oldRows[0].status;

        const { rows } = await client.query(`
            UPDATE tasks SET ${updateCols}
            WHERE id = $2 RETURNING *
        `, params);

        if (!rows.length) throw new Error('Task not found');
        const task = rows[0];

        // Determine event type
        let eventType: TaskEventType = 'UPDATED';
        if (newStatus === 'COMPLETED') eventType = 'COMPLETED';
        else if (newStatus === 'DISMISSED') eventType = 'DISMISSED';
        else if (newStatus === 'ESCALATED') eventType = 'ESCALATED';
        else if (newStatus === 'OPEN') eventType = 'REOPENED';

        await client.query(`
            INSERT INTO task_events (task_id, actor_user_id, event_type, payload)
            VALUES ($1, $2, $3, $4)
        `, [taskId, actorId, eventType, { note, previous_status: task.status, new_status: newStatus }]);

        // Escalation Notification
        if (newStatus === 'ESCALATED' && task.assigned_user_id) {
             await dispatchNotification(null, {
                user_id: task.assigned_user_id,
                title: 'Task Escalated',
                message: `Task escalated to CRITICAL: ${task.title}`,
                category: 'OPERATIONAL',
                signal: 'TASK_ESCALATED',
                link_target: `/agent/tasks`,
                idempotency_key: `TASK_ESCALATE_${task.id}_CRITICAL_${newStatus}`
            });
        }

        if (!injectedClient) await client.query('COMMIT');
        
        // Post-commit automation hook
        if (!injectedClient) {
            import('./automation.service').then(({ evaluateAndExecuteTrigger }) => {
                evaluateAndExecuteTrigger({
                    trigger_type: 'TASK_STATUS_CHANGED',
                    entity_type: 'TASK',
                    entity_id: task.id,
                    organization_id: task.organization_id,
                    actor_id: actorId,
                    current_state: task,
                    previous_state: { ...task, status: oldStatus } // Reconstruct simple previous state
                }).catch(e => console.error('Task Automation Hook Failed:', e));
            });
        }

        return task;
    } catch (e) {
        if (!injectedClient) await client.query('ROLLBACK');
        throw e;
    } finally {
        if (!injectedClient) client.release();
    }
}

export async function assignTask(taskId: string, newAssigneeId: string | null, actorId: string) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        const { rows: oldTasks } = await client.query(`SELECT assigned_user_id, title FROM tasks WHERE id = $1`, [taskId]);
        if (!oldTasks.length) throw new Error('Task not found');
        const oldAssignee = oldTasks[0].assigned_user_id;

        const { rows } = await client.query(`
            UPDATE tasks SET assigned_user_id = $1, updated_at = NOW()
            WHERE id = $2 RETURNING *
        `, [newAssigneeId, taskId]);

        const eventType = oldAssignee ? 'REASSIGNED' : 'ASSIGNED';

        await client.query(`
            INSERT INTO task_events (task_id, actor_user_id, event_type, payload)
            VALUES ($1, $2, $3, $4)
        `, [taskId, actorId, eventType, { old_assignee: oldAssignee, new_assignee: newAssigneeId }]);

        if (newAssigneeId && newAssigneeId !== oldAssignee) {
            await dispatchNotification(null, {
                user_id: newAssigneeId,
                title: 'Task Assigned To You',
                message: `You have been assigned: ${oldTasks[0].title}`,
                category: 'OPERATIONAL',
                signal: 'TASK_ASSIGNED',
                link_target: `/agent/tasks`,
                idempotency_key: `TASK_ASSIGN_${taskId}_${newAssigneeId}`
            });
        }

        await client.query('COMMIT');
        return rows[0];
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}

export async function scanAndCreateSLATasks(actorId: string) {
    const client = await pool.connect();
    let createdCount = 0;
    let escalatedCount = 0;
    let overdueCount = 0;
    try {
        await client.query('BEGIN');
        
        // 1. Acquire Concurrent Advisory Lock
        // Prevents two cron or manual overlapping runs. Releases automatically on COMMIT/ROLLBACK.
        const { rows: lockRows } = await client.query(`SELECT pg_try_advisory_xact_lock(171717) as acquired`);
        if (!lockRows[0].acquired) {
            await client.query('ROLLBACK');
            return { error: 'Scan already running' };
        }

        // 2. Materialize Overdue State dynamically before checking logic
        const { rowCount: updatedOverdue } = await client.query(`
            UPDATE tasks SET status = 'OVERDUE', updated_at = NOW()
            WHERE status IN ('OPEN', 'IN_PROGRESS') 
            AND due_at < NOW()
        `);
        overdueCount = updatedOverdue || 0;

        // SLA 1: IN_UNDERWRITING > 14 days
        const { rows: staleUnderwriting } = await client.query(`
            SELECT a.id, a.organization_id, a.created_at, c.first_name, c.last_name
            FROM applications a
            LEFT JOIN clients c ON a.client_id = c.id
            WHERE a.status = 'IN_UNDERWRITING'
            AND a.updated_at < NOW() - INTERVAL '14 days'
        `);
        for (const app of staleUnderwriting) {
            const appName = `${app.first_name || ''} ${app.last_name || ''}`.trim() || 'Unknown Client';
            const res = await createTask({
                organization_id: app.organization_id,
                source: 'AUTO_SCAN',
                task_type: 'UNDERWRITING_REVIEW',
                priority: 'MEDIUM',
                related_entity_type: 'APPLICATION',
                related_entity_id: app.id,
                title: `SLA Alert: ${appName} in Underwriting > 14 Days`,
                description: `Application has been stuck in Underwriting since ${new Date(app.created_at).toLocaleDateString()}.`,
                assigned_role_hint: 'ORG_OWNER'
            }, actorId);
            if (res.action === 'CREATED') createdCount++;
            if (res.action === 'DEDUPED') escalatedCount++;
        }

        // SLA 2: ISSUED not PLACED > 30 days
        const { rows: staleIssued } = await client.query(`
            SELECT a.id, a.organization_id, c.first_name, c.last_name
            FROM applications a
            LEFT JOIN clients c ON a.client_id = c.id
            WHERE a.status = 'ISSUED'
            AND a.updated_at < NOW() - INTERVAL '30 days'
        `);
        for (const app of staleIssued) {
            const appName = `${app.first_name || ''} ${app.last_name || ''}`.trim() || 'Unknown Client';
            const res = await createTask({
                organization_id: app.organization_id,
                source: 'AUTO_SCAN',
                task_type: 'PLACEMENT_CONFIRMATION',
                priority: 'HIGH',
                related_entity_type: 'APPLICATION',
                related_entity_id: app.id,
                title: `SLA Alert: ${appName} Issued but not Placed > 30 Days`,
                assigned_role_hint: 'ORG_OWNER'
            }, actorId);
            if (res.action === 'CREATED') createdCount++;
        }

        // SLA 3: Reconciliations Pending Lock > 14 days
        const { rows: stalePeriods } = await client.query(`
            SELECT id, organization_id, period_start_date, period_end_date
            FROM pay_periods
            WHERE status = 'OPEN'
            AND updated_at < NOW() - INTERVAL '14 days'
        `);
        for (const pp of stalePeriods) {
            const res = await createTask({
                // Global finance tasks belong to the master org or we can leave org_id as the period's org (which might be null if global)
                organization_id: pp.organization_id || '00000000-0000-0000-0000-000000000000', 
                source: 'AUTO_SCAN',
                task_type: 'FINANCIAL_CLOSE',
                priority: 'CRITICAL',
                related_entity_type: 'PAY_PERIOD',
                related_entity_id: pp.id,
                title: `SLA Alert: Pay Period \${pp.period_start_date} is OPEN > 14 Days`,
                assigned_role_hint: 'ADMIN'
            }, actorId);
            if (res.action === 'CREATED') createdCount++;
        }

        // Overdue marked natively at the beginning of the transaction.
        await client.query('COMMIT');
        return { createdCount, escalatedCount, overdueCount };
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}
