import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;

        const { rows } = await pool.query(`
            SELECT c.*, u.first_name || ' ' || u.last_name as created_by_name
            FROM communications c
            JOIN users u ON c.created_by_user_id = u.id
            WHERE c.id = $1
        `, [id]);

        if (rows.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'Communication not found' } }, { status: 404 });
        }

        const comm = rows[0];

        // Permission check
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (comm.organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized' } }, { status: 403 });
            }
            if (user.membership_role === 'ORG_AGENT' && comm.created_by_user_id !== user.id) {
                // If it's not their communication, they might have access via linked entity,
                // but direct detail fetch isn't allowed unless they own it, or they go through the entity route.
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized to view direct communication' } }, { status: 403 });
            }
        }

        return NextResponse.json({ ok: true, data: comm });
    } catch (error: any) {
        console.error('Get Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}

export async function PATCH(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;
        const body = await req.json();

        const { rows: current } = await pool.query(`SELECT organization_id, created_by_user_id FROM communications WHERE id = $1`, [id]);
        if (current.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'Communication not found' } }, { status: 404 });
        }

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (current[0].organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized org' } }, { status: 403 });
            }
            if (user.membership_role === 'ORG_AGENT' && current[0].created_by_user_id !== user.id) {
                return NextResponse.json({ ok: false, error: { message: 'Unauthorized agent' } }, { status: 403 });
            }
        }

        const updates: string[] = [];
        const values: any[] = [];
        let idx = 1;

        if (body.subject !== undefined) {
            updates.push(`subject = $${idx++}`);
            values.push(body.subject);
        }
        if (body.body !== undefined) {
            updates.push(`body = $${idx++}`);
            values.push(body.body);
        }
        if (body.summary !== undefined) {
            updates.push(`summary = $${idx++}`);
            values.push(body.summary);
        }
        if (body.outcome !== undefined) {
            updates.push(`outcome = $${idx++}`);
            values.push(body.outcome);
        }
        if (body.status !== undefined) {
            updates.push(`status = $${idx++}`);
            values.push(body.status);
        }

        if (updates.length === 0) {
            return NextResponse.json({ ok: true });
        }

        updates.push(`updated_at = NOW()`);
        values.push(id);

        const { rows } = await pool.query(`
            UPDATE communications
            SET ${updates.join(', ')}
            WHERE id = $${idx}
            RETURNING *
        `, values);

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'COMMUNICATION_UPDATED', 'COMMUNICATION', $2, $3)
        `, [user.id, id, JSON.stringify({ updates: body })]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        console.error('Update Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
