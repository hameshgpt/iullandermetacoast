import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { createPolicySchema, policyListQuerySchema } from '@/lib/validators/policies';
import { createPolicyService, listPoliciesService } from '@/lib/services/policies.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const parseResult = policyListQuerySchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid filters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await listPoliciesService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data.items>>({
            ok: true,
            data: data.items,
            meta: { page: parseResult.data.page, pageSize: parseResult.data.pageSize, total: data.total }
        });
    } catch (e: any) {
        let errorCode = e.code || AppErrorCodes.INTERNAL_ERROR;
        let status = e.status || 500;
        let message = 'Something went wrong while retrieving policies. Please try again.';

        if (errorCode === AppErrorCodes.VALIDATION_ERROR || errorCode === AppErrorCodes.FORBIDDEN || status === 409 || status === 404) {
            message = e.message;
        }
        
        return NextResponse.json<ApiError>({ ok: false, error: { code: errorCode, message } }, { status });
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        // Base mapping intent for Policies strictly locks structural instantiation to Management ops.
        // Even if valid, Service checks natively duplicate this guard mirroring optimal defense-in-depth patterns.
        requireCapability(user, ['ADMIN', 'OPS']);

        const body = await req.json();
        const parseResult = createPolicySchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await createPolicyService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });
    } catch (e: any) {
        let errorCode = e.code || AppErrorCodes.INTERNAL_ERROR;
        let status = e.status || 500;
        let message = 'Something went wrong while saving the policy. Please try again.';

        if (errorCode === AppErrorCodes.VALIDATION_ERROR || errorCode === AppErrorCodes.FORBIDDEN || status === 409 || status === 404) {
            message = e.message;
        }

        return NextResponse.json<ApiError>({ ok: false, error: { code: errorCode, message } }, { status });
    }
}