import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { uuidParamSchema } from '@/lib/validators/shared';
import { updateCommissionSchema, scrubCommissionForAgent } from '@/lib/validators/commissions';
import { updateCommissionService } from '@/lib/services/commissions.service';
import { getCommissionById } from '@/lib/repositories/commissions.repo';
import { withDbSessionContext } from '@/lib/db/with-db-session';
import { ApiSuccess, ApiError, AppErrorCodes, ApiErrorResponse } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 }); }

        // Mapped locally avoiding full service wrapper for pure-read efficiency in Commissions generic structure.
        let data = await withDbSessionContext(user, async (client) => {
            const result = await getCommissionById(client, idParse.data.id);
            if (!result) throw new ApiErrorResponse('Commission bound not found', AppErrorCodes.NOT_FOUND, 404);
            
            if (user.role === 'AGENT' && result.agent_id !== user.id) {
                throw new ApiErrorResponse('Forbidden', AppErrorCodes.FORBIDDEN, 403);
            }
            return result;
        });

        if (!['ADMIN', 'OPS'].includes(user.role)) {
            data = scrubCommissionForAgent(data) as any;
        }

        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 }); }

        const body = await req.json();
        const parseResult = updateCommissionSchema.safeParse(body);
        
        if (!parseResult.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } }, { status: 400 }); }

        const data = await updateCommissionService(user, idParse.data.id, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}