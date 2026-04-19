import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { permissions, requireCapability } from '@/lib/auth/require-role';
import { commissionListQuerySchema } from '@/lib/validators/commissions';
import { listCommissionsService } from '@/lib/services/commissions.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


// Commissions completely lack a POST creation endpoint natively. 
// Standard rules explicitly determine commissions map directly back from Policy creations.
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const parseResult = commissionListQuerySchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid filters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await listCommissionsService(user, parseResult.data);
        return NextResponse.json({
            ok: true,
            data: data.items,
            meta: { page: parseResult.data.page, pageSize: parseResult.data.pageSize, total: data.total, summary: data.summary }
        });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}