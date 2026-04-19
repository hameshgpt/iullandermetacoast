import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        
        const { rows } = await pool.query(`
            SELECT id, type, title, message, read as is_read, created_at
            FROM system_notifications
            WHERE user_id = $1
            ORDER BY created_at DESC
            LIMIT 50
        `, [user.id]);
        
        return NextResponse.json({ ok: true, data: { notifications: rows, unreadCount: rows.filter((r: any) => !r.is_read).length } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
