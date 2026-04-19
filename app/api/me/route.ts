import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


// UI Bootstrapping target
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        // Return active raw session natively
        return NextResponse.json<ApiSuccess<typeof user>>({ 
            ok: true, 
            data: user 
        }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.UNAUTHORIZED, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 401 });
    }
}