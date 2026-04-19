import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { bulkCreateTasksService, bulkUpdateTaskStatusService, bulkAssignTasksService } from '@/lib/services/tasks.service';
import { CreateTaskSchema, UpdateTaskStatusSchema, AssignTaskSchema } from '@/lib/validators/tasks';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';
import { requireCapability, permissions } from '@/lib/auth/require-role';

// Ensures strict evaluation preventing caching edge limits
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        const payload = await req.json();

        // Dynamically routing bulk execution types isolating mutations explicitly natively
        if (payload.action === 'CREATE' && Array.isArray(payload.tasks)) {
            requireCapability(user, permissions.tasks.create);
            const mapped = payload.tasks.map((t: any) => CreateTaskSchema.parse(t));
            const tasks = await bulkCreateTasksService(user, mapped);
            return NextResponse.json<ApiSuccess<{ tasks: any[] }>>({ ok: true, data: { tasks } }, { status: 201 });
        } 
        
        if (payload.action === 'UPDATE_STATUS' && Array.isArray(payload.task_ids) && payload.status) {
            requireCapability(user, permissions.tasks.update);
            // Note: Service layer handles row-level scope logic
            const parsed = UpdateTaskStatusSchema.parse({ status: payload.status });
            const tasks = await bulkUpdateTaskStatusService(user, payload.task_ids, parsed);
            return NextResponse.json<ApiSuccess<{ tasks: any[] }>>({ ok: true, data: { tasks } }, { status: 200 });
        }
        
        if (payload.action === 'ASSIGN' && Array.isArray(payload.task_ids) && payload.assigned_to_user_id !== undefined) {
            requireCapability(user, permissions.tasks.assign);
            const parsed = AssignTaskSchema.parse({ assigned_to_user_id: payload.assigned_to_user_id });
            const tasks = await bulkAssignTasksService(user, payload.task_ids, parsed);
            return NextResponse.json<ApiSuccess<{ tasks: any[] }>>({ ok: true, data: { tasks } }, { status: 200 });
        }

        throw new Error('Invalid bulk operation schema explicitly missing action vector mapping limits.');

    } catch (e: any) {
        if (e.name === 'ZodError') {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid Task Mass Payload arrays', details: e.errors } 
            }, { status: 400 });
        }
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}
