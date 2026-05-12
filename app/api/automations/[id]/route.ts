import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to manage automations.' } }, { status: 403 });
        }

        const body = await req.json();

        const { rows: existing } = await pool.query(`SELECT organization_id FROM automation_rules WHERE id = $1`, [params.id]);
        if (existing.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });

        if (existing[0].organization_id !== null && existing[0].organization_id !== user.organization_id && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized org access.' } }, { status: 403 });
        }

        const { rows } = await pool.query(`
            UPDATE automation_rules
            SET name = $1, description = $2, trigger_type = $3, entity_type = $4, is_active = $5, priority = $6, conditions = $7, actions = $8, updated_at = NOW()
            WHERE id = $9
            RETURNING *
        `, [body.name, body.description, body.trigger_type, body.entity_type, body.is_active, body.priority, JSON.stringify(body.conditions), JSON.stringify(body.actions), params.id]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}
