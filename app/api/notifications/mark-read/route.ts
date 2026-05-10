import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        const body = await request.json();
        
        if (body.markAll) {
            await pool.query(`UPDATE system_notifications SET read = true WHERE user_id = $1 AND read = false`, [user.id]);
        } else if (Array.isArray(body.ids) && body.ids.length > 0) {
            await pool.query(`UPDATE system_notifications SET read = true WHERE user_id = $1 AND id = ANY($2)`, [user.id, body.ids]);
        } else {
            return NextResponse.json({ ok: false, error: { message: 'Invalid payload' } }, { status: 400 });
        }
        
        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}