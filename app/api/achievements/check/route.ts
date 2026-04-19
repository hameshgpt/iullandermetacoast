import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { checkAndUnlockAchievements } from '@/lib/services/achievements.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


// POST: Trigger achievement check for current user (used by verification/proof scripts)
export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        const unlocked = await checkAndUnlockAchievements(user.id);
        
        return NextResponse.json<ApiSuccess<typeof unlocked>>({ 
            ok: true, 
            data: unlocked 
        }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}