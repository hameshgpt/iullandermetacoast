import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { leaderboardQuerySchema } from '@/lib/validators/leaderboards';
import { constructLeaderboardService } from '@/lib/services/leaderboards.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

// Available globally without explicit restrictive RBAC. Standard Agents see the entire Leaderboard array (Public)
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const parseResult = leaderboardQuerySchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid bounds', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await constructLeaderboardService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message } }, { status: e.status || 500 });
    }
}
