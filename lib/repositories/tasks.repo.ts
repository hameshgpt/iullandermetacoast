import { PoolClient } from 'pg';
import { CreateTaskInput, TaskDto } from '../validators/tasks';

export async function insertTask(client: PoolClient, creatorId: string, payload: CreateTaskInput): Promise<TaskDto> {
    const { rows } = await client.query(`
        INSERT INTO system_tasks (
            task_type, linked_entity_type, linked_entity_id, title, description,
            priority, assigned_to_user_id, created_by_user_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
    `, [
        payload.task_type, payload.linked_entity_type || null, payload.linked_entity_id || null, 
        payload.title, payload.description || null, payload.priority, payload.assigned_to_user_id || null, creatorId
    ]);
    return rows[0];
}

export async function updateTaskStatus(client: PoolClient, taskId: string, status: string): Promise<TaskDto> {
    const isDone = status === 'DONE';
    const { rows } = await client.query(`
        UPDATE system_tasks 
        SET status = $1, 
            completed_at = ${isDone ? 'NOW()' : 'NULL'},
            updated_at = NOW()
        WHERE id = $2
        RETURNING *
    `, [status, taskId]);
    return rows[0];
}

export async function updateTaskAssignee(client: PoolClient, taskId: string, assigneeId: string | null): Promise<TaskDto> {
    const { rows } = await client.query(`
        UPDATE system_tasks 
        SET assigned_to_user_id = $1, 
            updated_at = NOW()
        WHERE id = $2
        RETURNING *
    `, [assigneeId, taskId]);
    return rows[0];
}

export async function getTaskById(client: PoolClient, taskId: string): Promise<TaskDto | null> {
    const { rows } = await client.query(`SELECT * FROM system_tasks WHERE id = $1`, [taskId]);
    return rows[0] || null;
}

export async function fetchAllRelevantTasks(client: PoolClient, userId: string, role: string, filterAssigneeId?: string | null): Promise<TaskDto[]> {
    // Admins and Ops see everything. Managers see everything. (Given their org context limit, for V1 we open to all Ops/Admin/Manager)
    // Assigned users always see their own tasks.
    const isManagement = ['ADMIN', 'OPS', 'MANAGER'].includes(role);
    
    // Hard boundary restricting Agents strictly to exactly assigned vectors
    if (!isManagement) {
        const { rows } = await client.query(`
            SELECT t.*, 
                   a.first_name || ' ' || a.last_name as assigned_user_name,
                   c.first_name || ' ' || c.last_name as creator_user_name
            FROM system_tasks t
            LEFT JOIN users a ON t.assigned_to_user_id = a.id
            LEFT JOIN users c ON t.created_by_user_id = c.id
            WHERE t.assigned_to_user_id = $1
            ORDER BY t.created_at DESC
        `, [userId]);
        return rows;
    }

    // Dynamically bind optional filter cleanly preventing sql injection natively explicitly cleanly cleanly
    const queryStr = `
        SELECT t.*, 
               a.first_name || ' ' || a.last_name as assigned_user_name,
               c.first_name || ' ' || c.last_name as creator_user_name
        FROM system_tasks t
        LEFT JOIN users a ON t.assigned_to_user_id = a.id
        LEFT JOIN users c ON t.created_by_user_id = c.id
        ${filterAssigneeId ? 'WHERE t.assigned_to_user_id = $1' : ''}
        ORDER BY t.status = 'DONE' ASC, t.created_at DESC
        LIMIT 200
    `;
    const queryParams = filterAssigneeId ? [filterAssigneeId] : [];
    
    const { rows } = await client.query(queryStr, queryParams);
    
    return rows;
}
