import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getWorkloadIntelligenceService } from '@/lib/services/workload.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

// Forcing strict live execution rejecting Vercel cached boundaries smoothly 
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        // Dynamically invoking explicit analytical boundaries
        const data = await getWorkloadIntelligenceService(user);
        
        return NextResponse.json<ApiSuccess<any>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
