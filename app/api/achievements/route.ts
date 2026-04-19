import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { fetchPendingPersonalCelebrations, markCelebrationsViewed } from '@/lib/services/achievements.service';
import { ApiErrorResponse, AppErrorCodes, ApiSuccess, ApiError } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


// Get currently unviewed personal celebrations for the active user
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const data = await fetchPendingPersonalCelebrations(user.id);
        
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
        console.error('[achievements]', e.message, e.stack?.split('\n')[1]?.trim());
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}

// Mark multiple celebrations as viewed
export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        const body = await req.json();
        
        if (!body.ids || !Array.isArray(body.ids)) {
            throw new ApiErrorResponse('Valid array of IDs strictly required', AppErrorCodes.VALIDATION_ERROR, 400);
        }

        await markCelebrationsViewed(body.ids, user.id);
        
        return NextResponse.json<ApiSuccess<null>>({ ok: true, data: null }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}