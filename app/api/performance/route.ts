import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getPerformanceDashboardData } from '@/lib/services/performance.service';
import { ApiErrorResponse, ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const searchParams = req.nextUrl.searchParams;
        const period = searchParams.get('period') as any;
        const dateFrom = searchParams.get('dateFrom') || undefined;
        const dateTo = searchParams.get('dateTo') || undefined;
        const organizationId = searchParams.get('organizationId') || undefined;

        const data = await getPerformanceDashboardData({
            period: period || undefined,
            dateFrom,
            dateTo,
            organizationId
        }, user);

        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}