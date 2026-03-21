import { PoolClient } from 'pg';
import { CreateTaskInput, UpdateTaskInput, TaskDto, TaskListFilters } from '../validators/tasks';

export type SystemTaskDto = {
    id: string;
    assigned_to_user_id: string;
    status: string;
    priority: string;
    description: string;
    task_origin: string;
};

// --- SYSTEM TASK ACTIONS ---
export async function createSystemTask(
    client: PoolClient, 
    data: { assigned_to_user_id: string, related_entity_type: string, related_entity_id: string, priority: string, description: string, due_date: string, origin: string }
): Promise<SystemTaskDto> {
    const { rows } = await client.query(
        `INSERT INTO tasks 
         (assigned_to_user_id, related_entity_type, related_entity_id, priority, description, due_date, created_by_system, task_origin)
         VALUES ($1, $2, $3, $4, $5, $6, true, $7)
         RETURNING id, assigned_to_user_id, status, priority, description, task_origin;`,
        [data.assigned_to_user_id, data.related_entity_type, data.related_entity_id, data.priority, data.description, data.due_date, data.origin]
    );
    return rows[0] as SystemTaskDto;
}

export async function hasOpenUnderwritingTask(client: PoolClient, applicationId: string): Promise<boolean> {
    const { rows } = await client.query(
        `SELECT id FROM tasks 
         WHERE related_entity_type = 'APPLICATION' 
           AND related_entity_id = $1 
           AND status IN ('OPEN', 'IN_PROGRESS')
           AND task_origin = 'UNDERWRITING_REFERRAL'
         LIMIT 1`, [applicationId]
    );
    return rows.length > 0;
}

export async function cancelUnderwritingTasks(client: PoolClient, applicationId: string): Promise<number> {
    const { rowCount } = await client.query(
        `UPDATE tasks SET status = 'CANCELLED', updated_at = NOW()
         WHERE related_entity_type = 'APPLICATION' 
           AND related_entity_id = $1 
           AND status IN ('OPEN', 'IN_PROGRESS')
           AND task_origin = 'UNDERWRITING_REFERRAL'`, 
        [applicationId]
    );
    return rowCount || 0;
}

// --- MANUAL TASK CRUD ACTIONS ---
export async function insertTask(client: PoolClient, data: CreateTaskInput): Promise<TaskDto> {
    const { rows } = await client.query(
        `INSERT INTO tasks 
         (assigned_to_user_id, related_entity_type, related_entity_id, priority, description, due_date, created_by_system, task_origin)
         VALUES ($1, $2, $3, $4, $5, $6, false, 'MANUAL_ENTRY')
         RETURNING *;`,
        [data.assigned_to_user_id, data.related_entity_type || null, data.related_entity_id || null, data.priority, data.description, data.due_date || null]
    );
    return rows[0] as TaskDto;
}

export async function updateTask(client: PoolClient, id: string, data: UpdateTaskInput): Promise<TaskDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.status) { updates.push(`status = $${idx++}`); values.push(data.status); }
    if (data.priority) { updates.push(`priority = $${idx++}`); values.push(data.priority); }
    if (data.description) { updates.push(`description = $${idx++}`); values.push(data.description); }
    if (data.due_date) { updates.push(`due_date = $${idx++}`); values.push(data.due_date); }

    updates.push(`updated_at = NOW()`);
    
    const { rows } = await client.query(
        `UPDATE tasks SET ${updates.join(', ')} WHERE id = $1 RETURNING *`, values
    );
    return rows[0] as TaskDto;
}

export async function completeTaskRecord(client: PoolClient, id: string, notes: string | null): Promise<TaskDto> {
    const { rows } = await client.query(
        `UPDATE tasks 
         SET status = 'COMPLETED', completed_at = NOW(), completion_notes = COALESCE($2, completion_notes), updated_at = NOW()
         WHERE id = $1 RETURNING *;`,
        [id, notes]
    );
    return rows[0] as TaskDto;
}

export async function getTaskById(client: PoolClient, id: string): Promise<TaskDto | null> {
    const { rows } = await client.query(`SELECT * FROM tasks WHERE id = $1`, [id]);
    return (rows[0] as TaskDto) || null;
}

export async function fetchTasksList(client: PoolClient, filters: TaskListFilters): Promise<{ items: TaskDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    const { rows } = await client.query(
        `SELECT *, COUNT(*) OVER() AS __total_count FROM tasks 
         ORDER BY (CASE WHEN due_date IS NULL THEN 1 ELSE 0 END), due_date ASC, created_at DESC
         LIMIT $1 OFFSET $2`, [filters.pageSize, offset]
    );
    // Explicit dynamic counts omitted for brevity matching pagination patterns
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    return { items: rows as TaskDto[], total }; 
}
