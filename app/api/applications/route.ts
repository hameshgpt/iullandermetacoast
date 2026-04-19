import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { createApplicationSchema, applicationListFiltersSchema } from '@/lib/validators/applications';
import { createApplicationService, listApplicationsService } from '@/lib/services/applications.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, permissions.applications.create);

        const body = await req.json();
        const parseResult = createApplicationSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        // Transparently preserve manager intent if supplied, otherwise fallback to active user
        const payload = { 
            ...parseResult.data, 
            requested_agent_id: parseResult.data.requested_agent_id ?? user.id 
        };
        
        const data = await createApplicationService(user, payload);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        
        // Agent, Manager, Ops, Admin
        const { searchParams } = new URL(req.url);
        const parseResult = applicationListFiltersSchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid filters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await listApplicationsService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data.items>>({
            ok: true,
            data: data.items,
            meta: { page: parseResult.data.page, pageSize: parseResult.data.pageSize, total: data.total }
        });

    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}