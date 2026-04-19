import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { logSoldPolicySchema } from '@/lib/validators/deals';
import { agentLogSoldPolicyService } from '@/lib/services/deals.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.clients.create);

        const body = await req.json();
        const parseResult = logSoldPolicySchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }
        
        const data = await agentLogSoldPolicyService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
