import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { z } from 'zod';
import { pool } from '@/lib/db/pool';
import { applySelectedMatches } from '@/lib/services/statement-matching.service';
import { getStatementBatch } from '@/lib/repositories/statement-import.repo';
import { ApiSuccess, ApiError, AppErrorCodes, uuidParamSchema } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

const applySchema = z.object({
    statement_row_ids: z.array(z.string().uuid()).min(1).max(1000),
    force_approve_variance: z.boolean().optional().default(false)
});

// POST: Apply selected matched rows to commission records
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN']); // Apply is ADMIN-only (mutates commission rows)

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 });
        }

        const body = await req.json();
        const parseResult = applySchema.safeParse(body);
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({
                ok: false,
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() }
            }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const batch = await getStatementBatch(client, idParse.data.id);
            if (!batch) {
                await client.query('ROLLBACK');
                return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.NOT_FOUND, message: 'Batch not found' } }, { status: 404 });
            }

            // Only apply from PREVIEW_READY or PARTIALLY_APPLIED batches
            if (!['PREVIEW_READY', 'PARTIALLY_APPLIED'].includes(batch.status)) {
                await client.query('ROLLBACK');
                return NextResponse.json<ApiError>({
                    ok: false,
                    error: { code: AppErrorCodes.BUSINESS_RULE_VIOLATION, message: `Cannot apply from batch in status ${batch.status}. Run matching first.` }
                }, { status: 400 });
            }

            const result = await applySelectedMatches(
                client,
                idParse.data.id,
                parseResult.data.statement_row_ids,
                user.id,
                batch.organization_id,
                { force_approve_variance: parseResult.data.force_approve_variance }
            );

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
