import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
// Contact attempts generally map explicitly to the owning entities inside RLS implicitly, so top level role readOwn captures generic intent.
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { createContactAttemptSchema, contactAttemptListQuerySchema } from '@/lib/validators/contact-attempts';
import { createContactAttemptService, listContactAttemptsService } from '@/lib/services/contact-attempts.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        // Since Contact attempts don't have explicit custom capability arrays in the master prompt, we default to base user permissions globally.
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const parseResult = contactAttemptListQuerySchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid filters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await listContactAttemptsService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data.items>>({
            ok: true,
            data: data.items,
            meta: { page: parseResult.data.page, pageSize: parseResult.data.pageSize, total: data.total }
        });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        // Uses general 'create' mapping intent
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN']);

        const body = await req.json();
        const parseResult = createContactAttemptSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await createContactAttemptService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 201 });
    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}