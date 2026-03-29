import { PoolClient } from 'pg';

export interface WorkloadSlaDto {
    unassigned_tasks: number;
    open_older_than_24h: number;
    needs_review_older_than_48h: number;
    overdue_tasks: number;
    avg_close_time_seconds: number | null;
}

export interface AssigneeWorkloadDto {
    user_id: string;
    user_name: string;
    open_tasks: number;
    in_progress_tasks: number;
    overdue_tasks: number;
    completed_last_7d: number;
    active_needs_review_owned: number;
    avg_close_time_seconds: number | null;
}

export interface WorkloadIntelligenceDto {
    slas: WorkloadSlaDto;
    assignees: AssigneeWorkloadDto[];
    recommended_assignee_id: string | null;
}

export async function fetchWorkloadMetrics(client: PoolClient): Promise<WorkloadIntelligenceDto> {
    // 1. Calculate Global SLA Thresholds natively executing read-only limits smoothly
    const { rows: slaRows } = await client.query(`
        SELECT
            COUNT(*) FILTER (WHERE status = 'OPEN' AND assigned_to_user_id IS NULL) AS unassigned_tasks,
            COUNT(*) FILTER (WHERE status = 'OPEN' AND created_at < NOW() - INTERVAL '24 hours') AS open_older_than_24h,
            COUNT(*) FILTER (WHERE status IN ('OPEN', 'IN_PROGRESS') AND due_at < NOW()) AS overdue_tasks,
            AVG(EXTRACT(EPOCH FROM (completed_at - created_at))) FILTER (WHERE status = 'DONE' AND completed_at IS NOT NULL AND completed_at > created_at) AS avg_close_time_seconds,
            (SELECT COUNT(*) FROM policy_commissions WHERE comp_status = 'NEEDS_REVIEW' AND created_at < NOW() - INTERVAL '48 hours') AS needs_review_older_than_48h
        FROM system_tasks
    `);

    const slas: WorkloadSlaDto = {
        unassigned_tasks: parseInt(slaRows[0].unassigned_tasks || '0'),
        open_older_than_24h: parseInt(slaRows[0].open_older_than_24h || '0'),
        needs_review_older_than_48h: parseInt(slaRows[0].needs_review_older_than_48h || '0'),
        overdue_tasks: parseInt(slaRows[0].overdue_tasks || '0'),
        avg_close_time_seconds: slaRows[0].avg_close_time_seconds ? parseFloat(slaRows[0].avg_close_time_seconds) : null,
    };

    // 2. Map Operator Throughput accurately mapping assignments dynamically
    const { rows: assigneeRows } = await client.query(`
        SELECT
            u.id AS user_id,
            u.first_name || ' ' || u.last_name AS user_name,
            COUNT(t.id) FILTER (WHERE t.status = 'OPEN') AS open_tasks,
            COUNT(t.id) FILTER (WHERE t.status = 'IN_PROGRESS') AS in_progress_tasks,
            COUNT(t.id) FILTER (WHERE t.status IN ('OPEN', 'IN_PROGRESS') AND t.due_at < NOW()) AS overdue_tasks,
            COUNT(t.id) FILTER (WHERE t.status = 'DONE' AND t.completed_at >= NOW() - INTERVAL '7 days') AS completed_last_7d,
            AVG(EXTRACT(EPOCH FROM (t.completed_at - t.created_at))) FILTER (WHERE t.status = 'DONE' AND t.completed_at IS NOT NULL AND t.completed_at > t.created_at) AS avg_close_time_seconds,
            (SELECT COUNT(pc.id) FROM system_tasks st JOIN policy_commissions pc ON st.linked_entity_id = pc.id::text WHERE st.assigned_to_user_id = u.id AND st.linked_entity_type = 'POLICY_COMMISSION' AND st.status IN ('OPEN', 'IN_PROGRESS') AND pc.comp_status = 'NEEDS_REVIEW') AS active_needs_review_owned
        FROM users u
        LEFT JOIN system_tasks t ON t.assigned_to_user_id = u.id
        WHERE u.role IN ('ADMIN', 'OPS', 'MANAGER')
        GROUP BY u.id, u.first_name, u.last_name
    `);

    // Parse array variables validating formats natively
    const assignees: AssigneeWorkloadDto[] = assigneeRows.map(row => ({
        user_id: row.user_id,
        user_name: row.user_name,
        open_tasks: parseInt(row.open_tasks || '0'),
        in_progress_tasks: parseInt(row.in_progress_tasks || '0'),
        overdue_tasks: parseInt(row.overdue_tasks || '0'),
        completed_last_7d: parseInt(row.completed_last_7d || '0'),
        active_needs_review_owned: parseInt(row.active_needs_review_owned || '0'),
        avg_close_time_seconds: row.avg_close_time_seconds ? parseFloat(row.avg_close_time_seconds) : null,
    }));

    // 3. Smart Assignment Calculation dynamically resolving lowest constraint natively (Read-Only)
    let recommended_assignee_id: string | null = null;
    if (assignees.length > 0) {
        // Sort explicitly by active backlog (Lowest [Open + In Progress] counts)
        const sorted = [...assignees].sort((a, b) => {
            const loadA = a.open_tasks + a.in_progress_tasks;
            const loadB = b.open_tasks + b.in_progress_tasks;
            return loadA - loadB;
        });
        recommended_assignee_id = sorted[0].user_id;
    }

    return {
        slas,
        assignees,
        recommended_assignee_id
    };
}
