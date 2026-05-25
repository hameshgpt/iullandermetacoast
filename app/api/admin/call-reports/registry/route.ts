import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const client = await pool.connect();
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const { rows } = await client.query(`
            SELECT * FROM call_source_registry 
            ORDER BY is_active DESC, created_at DESC
        `);

        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        console.error('Error fetching registry:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}
