import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized to manage sequences.' } }, { status: 403 });
        }

        const body = await req.json();

        const { rows: existing } = await pool.query(`SELECT organization_id FROM workflow_sequences WHERE id = $1`, [params.id]);
        if (existing.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });

        if (existing[0].organization_id !== null && existing[0].organization_id !== user.organization_id && user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized org access.' } }, { status: 403 });
        }

        const { rows } = await pool.query(`
            UPDATE workflow_sequences
            SET name = $1, sequence_type = $2, is_active = $3, updated_at = NOW()
            WHERE id = $4
            RETURNING *
        `, [body.name, body.sequence_type, body.is_active, params.id]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (error: any) {
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}
