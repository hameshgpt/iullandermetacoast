import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { CreateTaskSchema, taskListQuerySchema } from '@/lib/validators/tasks';
import { createTaskService, listTasksService } from '@/lib/services/tasks.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.tasks?.readOwn || ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const parseResult = taskListQuerySchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid filters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const items = await listTasksService(user, (parseResult.data as any).assigned_to_user_id || null, parseResult.data as any);
        return NextResponse.json<ApiSuccess<typeof items>>({
            ok: true,
            data: items,
            meta: { page: parseResult.data.page, pageSize: parseResult.data.pageSize, total: items.length }
        });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.tasks?.create || ['AGENT', 'MANAGER', 'ADMIN']);

        const body = await req.json();
        const parseResult = CreateTaskSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await createTaskService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });
    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}