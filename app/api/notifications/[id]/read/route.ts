import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';


export async function PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        const { rows } = await pool.query(`
            UPDATE system_notifications
            SET read = TRUE
            WHERE id = $1 AND user_id = $2
            RETURNING id, read as is_read
        `, [params.id, user.id]);
        
        if (rows.length === 0) return NextResponse.json({ ok: false, error: { message: 'Not found', code: 'NOT_FOUND' } }, { status: 404 });
        
        return NextResponse.json({ ok: true, data: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}