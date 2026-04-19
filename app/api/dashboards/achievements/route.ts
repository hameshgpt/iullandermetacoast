import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(); 
        
        // Fetch all achievements unlocked by this agent
        const res = await pool.query(`
            SELECT achievement_id, period_key, threshold_value, created_at
            FROM agent_achievements
            WHERE agent_id = $1
            ORDER BY created_at DESC
        `, [user.id]);
        
        return NextResponse.json<ApiSuccess<typeof res.rows>>({ ok: true, data: res.rows }, { status: 200 });
    } catch (e: any) {
        console.error('[dashboard-achievements]', e.message);
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
