import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { fetchPublicLiveWins } from '@/lib/services/achievements.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

// Do not cache aggressively, this is a live feed
export const dynamic = 'force-dynamic'; 

export async function GET(req: NextRequest) {
    try {
        await requireUser(); 
        
        const data = await fetchPublicLiveWins(10);
        
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
        console.error('[dashboard-wins]', e.message);
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
