import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { uuidParamSchema } from '@/lib/validators/shared';
import { updateTaskSchema } from '@/lib/validators/tasks';
import { getTaskWithContextService, updateTaskStatusService } from '@/lib/services/tasks.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.tasks?.readOwn || ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) {
             return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        const data = await getTaskWithContextService(user, idParse.data.id);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.tasks?.update || ['AGENT', 'MANAGER', 'ADMIN']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        const body = await req.json();
        const parseResult = updateTaskSchema.safeParse(body);
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } }, { status: 400 });
        }

        const data = await updateTaskStatusService(user, idParse.data.id, { status: parseResult.data.status || 'IN_PROGRESS' });
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}