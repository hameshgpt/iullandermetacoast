import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { fetchAgencyRecords } from '@/lib/services/records.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export const revalidate = 60; // Cache heavily (every 60s) natively

export async function GET(req: NextRequest) {
    try {
        await requireUser(); // Ensure strict auth bounding natively
        
        const data = await fetchAgencyRecords();
        
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
        console.error('[agency-records]', e.message, e.stack?.split('\n')[1]?.trim());
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}