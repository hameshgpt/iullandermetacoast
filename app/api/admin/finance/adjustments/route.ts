import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }
        const body = await request.json();
        
        const { rows } = await pool.query(`
            INSERT INTO commission_adjustments (organization_id, user_id, adjustment_type, amount, note, created_by)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `, [body.organization_id, body.user_id, body.adjustment_type, body.amount, body.note, user.id]);

        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
