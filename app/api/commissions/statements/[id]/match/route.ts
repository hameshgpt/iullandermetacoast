import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { z } from 'zod';
import { pool } from '@/lib/db/pool';
import { runMatchingForBatch } from '@/lib/services/statement-matching.service';
import { getStatementBatch } from '@/lib/repositories/statement-import.repo';
import { ApiSuccess, ApiError, AppErrorCodes, uuidParamSchema } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

// POST: Run matching on a batch
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const batch = await getStatementBatch(client, idParse.data.id);
            if (!batch) {
                await client.query('ROLLBACK');
                return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.NOT_FOUND, message: 'Batch not found' } }, { status: 404 });
            }

            // Org scoping
            if (batch.organization_id !== user.organization_id && user.role !== 'ADMIN') {
                await client.query('ROLLBACK');
                return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.FORBIDDEN, message: 'Unauthorized' } }, { status: 403 });
            }

            // Only match UPLOADED or PREVIEW_READY batches (re-matching is allowed)
            if (!['UPLOADED', 'PREVIEW_READY'].includes(batch.status)) {
                await client.query('ROLLBACK');
                return NextResponse.json<ApiError>({
                    ok: false,
                    error: { code: AppErrorCodes.BUSINESS_RULE_VIOLATION, message: `Cannot match batch in status ${batch.status}` }
                }, { status: 400 });
            }

            const result = await runMatchingForBatch(client, idParse.data.id, batch.organization_id, user.id);
            await client.query('COMMIT');

            return NextResponse.json<ApiSuccess<typeof result>>({ ok: true, data: result });

        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }

    } catch (e: any) {
        return NextResponse.json<ApiError>({
            ok: false,
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message || 'An unexpected server error occurred' }
        }, { status: e.status || 500 });
    }
}
