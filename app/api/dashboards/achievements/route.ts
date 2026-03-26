import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { sql } from '@/lib/db/vercel-mock';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser(); 
        
        // Fetch all achievements unlocked by this agent
        const res = await sql`
            SELECT achievement_id, period_key, threshold_value, created_at
            FROM agent_achievements
            WHERE agent_id = ${user.id}
            ORDER BY created_at DESC
        `;
        
        return NextResponse.json<ApiSuccess<typeof res.rows>>({ ok: true, data: res.rows }, { status: 200 });
    } catch (e: any) {
        console.error('[dashboard-achievements]', e.message);
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message } 
        }, { status: e.status || 500 });
    }
}
