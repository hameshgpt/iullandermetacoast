import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const { rows } = await pool.query(`
            SELECT id, name
            FROM organizations 
            WHERE is_active = true 
            ORDER BY name ASC
        `);

        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message || 'Failed to fetch organizations' }, { status: e.status || 500 });
    }
}
