import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const { rows } = await pool.query(`
            SELECT 
                cra.id,
                cra.action_type,
                cra.resolution_status,
                cra.note,
                cra.review_reason,
                cra.created_at,
                u.first_name as actor_first_name,
                u.last_name as actor_last_name,
                o.name as organization_name
            FROM compensation_review_actions cra
            LEFT JOIN users u ON cra.actor_user_id = u.id
            LEFT JOIN organizations o ON cra.organization_id = o.id
            ORDER BY cra.created_at DESC
            LIMIT 100
        `);

        return NextResponse.json({ ok: true, data: { history: rows } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
