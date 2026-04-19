import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { pool } from '@/lib/db/pool';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS', 'MANAGER']);

        const { searchParams } = new URL(req.url);
        const limit = parseInt(searchParams.get('limit') || '100');

        const { rows } = await pool.query(`
            SELECT id, rule_name, linked_entity_type, linked_entity_id, period_key, action_taken, created_at
            FROM automation_logs
            ORDER BY created_at DESC
            LIMIT $1
        `, [limit]);

        return NextResponse.json<ApiSuccess<typeof rows>>({ ok: true, data: rows }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
