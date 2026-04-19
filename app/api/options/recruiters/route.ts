import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        // Allow any authenticated user in the ops side to see valid recruiters
        if (!['ADMIN', 'MANAGER', 'OPS', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } }, { status: 403 });
        }

        const { rows } = await pool.query(`
            SELECT id, first_name, last_name, role
            FROM users
            WHERE is_active = TRUE AND role IN ('RECRUITER', 'MANAGER', 'ADMIN')
            ORDER BY first_name ASC
        `);
        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: e.status || 500 });
    }
}
