import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { assignTask, updateTaskStatus, TaskStatus } from '@/lib/services/task.service';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const taskId = params.id;
        const body = await request.json();

        // Check if task exists and we have permissions
        const { rows: existing } = await pool.query(`SELECT * FROM tasks WHERE id = $1`, [taskId]);
        if (!existing.length) return NextResponse.json({ ok: false, error: { message: 'Task not found' } }, { status: 404 });
        const task = existing[0];

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role === 'ORG_AGENT') {
                if (task.assigned_user_id !== user.id && task.created_by_user_id !== user.id) {
                    return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
                }
            } else {
                if (task.organization_id !== user.organization_id) {
                    return NextResponse.json({ ok: false, error: { message: 'Cross-organization modification denied.' } }, { status: 403 });
                }
            }
        }

        let result;
        if (body.action === 'ASSIGN') {
            if (user.membership_role === 'ORG_AGENT' && body.assigned_user_id !== user.id) {
                return NextResponse.json({ ok: false, error: { message: 'Agents can only assign to themselves.' } }, { status: 403 });
            }
            result = await assignTask(taskId, body.assigned_user_id, user.id);
        } else if (body.action === 'UPDATE_STATUS') {
            result = await updateTaskStatus(taskId, body.status as TaskStatus, user.id, body.note);
        } else {
            return NextResponse.json({ ok: false, error: { message: 'Invalid action' } }, { status: 400 });
        }

        return NextResponse.json({ ok: true, data: result });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}