import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function PATCH(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const user = await requireUser();
        const { id } = params;

        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to edit templates' } }, { status: 403 });
        }

        // Verify template belongs to org
        const { rows: tmplRows } = await pool.query(`SELECT organization_id, is_global FROM communication_templates WHERE id = $1`, [id]);
        if (tmplRows.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'Template not found' } }, { status: 404 });
        }

        if (tmplRows[0].is_global && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Cannot edit global template' } }, { status: 403 });
        }

        if (!tmplRows[0].is_global && tmplRows[0].organization_id !== user.organization_id && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized org' } }, { status: 403 });
        }

        const body = await req.json();

        const updates: string[] = [];
        const values: any[] = [];
        let idx = 1;

        if (body.name !== undefined) {
            updates.push(`name = $${idx++}`);
            values.push(body.name);
        }
        if (body.subject_template !== undefined) {
            updates.push(`subject_template = $${idx++}`);
            values.push(body.subject_template);
        }
        if (body.body_template !== undefined) {
            updates.push(`body_template = $${idx++}`);
            values.push(body.body_template);
        }
        if (body.is_active !== undefined) {
            updates.push(`is_active = $${idx++}`);
            values.push(body.is_active);
        }

        if (updates.length === 0) {
            return NextResponse.json({ ok: true });
        }

        updates.push(`updated_at = NOW()`);
        values.push(id);

        const { rows } = await pool.query(`
            UPDATE communication_templates
            SET ${updates.join(', ')}
            WHERE id = $${idx}
            RETURNING *
        `, values);

        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'COMMUNICATION_TEMPLATE_UPDATED', 'TEMPLATE', $2, $3)
        `, [user.id, rows[0].id, JSON.stringify({ updates: body })]);

        return NextResponse.json({ ok: true, data: rows[0] });

    } catch (error: any) {
        console.error('Update Template Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
