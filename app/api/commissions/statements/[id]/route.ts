import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { getStatementBatchService, listStatementRowsService } from '@/lib/services/statement-import.service';
import { ApiSuccess, ApiError, AppErrorCodes, uuidParamSchema } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

// GET: Get batch details with row listing
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        const { searchParams } = new URL(req.url);
        const page = parseInt(searchParams.get('page') || '1', 10);
        const pageSize = parseInt(searchParams.get('pageSize') || '50', 10);
        const statusFilter = searchParams.get('status') || undefined;

        const [batch, rowData] = await Promise.all([
            getStatementBatchService(user, idParse.data.id),
            listStatementRowsService(user, idParse.data.id, statusFilter, page, pageSize)
        ]);

        return NextResponse.json({
            ok: true,
            data: {
                batch,
                rows: rowData.items,
                summary: rowData.summary
            },
            meta: { page, pageSize, total: rowData.total }
        });

    } catch (e: any) {
        return NextResponse.json<ApiError>({
            ok: false,
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message || 'An unexpected server error occurred' }
        }, { status: e.status || 500 });
    }
}
