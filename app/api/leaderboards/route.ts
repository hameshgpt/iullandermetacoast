import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { leaderboardQuerySchema } from '@/lib/validators/leaderboards';
import { constructLeaderboardService } from '@/lib/services/leaderboards.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


const cache = new Map<string, { data: any, timestamp: number }>();
const CACHE_TTL = 45 * 1000; // 45 seconds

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

        const cacheKey = `${user.id}-${req.url}`;
        if (cache.has(cacheKey)) {
            const cached = cache.get(cacheKey)!;
            if (Date.now() - cached.timestamp < CACHE_TTL) {
                return NextResponse.json<ApiSuccess<any>>({ ok: true, data: cached.data }, { status: 200, headers: { 'X-Cache': 'HIT' } });
            }
        }

        const data = await constructLeaderboardService(user, parseResult.data);
        cache.set(cacheKey, { data, timestamp: Date.now() });

        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200, headers: { 'X-Cache': 'MISS' } });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}