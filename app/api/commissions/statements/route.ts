import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { z } from 'zod';
import { uploadStatementService, listStatementBatchesService } from '@/lib/services/statement-import.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

const uploadSchema = z.object({
    carrier_id: z.string().uuid().optional(),
    carrier_name: z.string().optional(),
    statement_date: z.string(),
    statement_period: z.string().optional(),
    source_filename: z.string().optional(),
    rows: z.array(z.record(z.string(), z.any())).min(1).max(5000)
});

// POST: Upload carrier statement (parsed CSV as JSON array)
export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const body = await req.json();
        const parseResult = uploadSchema.safeParse(body);

        if (!parseResult.success) {
            return NextResponse.json<ApiError>({
                ok: false,
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() }
            }, { status: 400 });
        }

        const batch = await uploadStatementService(user, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof batch>>({ ok: true, data: batch }, { status: 201 });

    } catch (e: any) {
        const isDuplicate = e.message?.includes('DUPLICATE_STATEMENT_UPLOAD');
        return NextResponse.json<ApiError>({
            ok: false,
            error: {
                code: isDuplicate ? AppErrorCodes.CONFLICT : (e.code || AppErrorCodes.INTERNAL_ERROR),
                message: isDuplicate ? e.message : (
                    ['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT'].includes(e.code) ? e.message : 'An unexpected server error occurred'
                )
            }
        }, { status: isDuplicate ? 409 : (e.status || 500) });
    }
}

// GET: List statement batches
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const page = parseInt(searchParams.get('page') || '1', 10);
        const pageSize = parseInt(searchParams.get('pageSize') || '25', 10);

        const data = await listStatementBatchesService(user, page, pageSize);
        return NextResponse.json({ ok: true, data: data.items, meta: { page, pageSize, total: data.total } });

    } catch (e: any) {
        return NextResponse.json<ApiError>({
            ok: false,
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message || 'An unexpected server error occurred' }
        }, { status: e.status || 500 });
    }
}
