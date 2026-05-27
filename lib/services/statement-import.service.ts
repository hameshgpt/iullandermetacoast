import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import {
    createStatementBatch,
    listStatementBatches,
    getStatementBatch,
    listStatementRows,
    updateBatchRollups,
    StatementBatchInput,
    StatementBatchDto,
    StatementRowDto
} from '../repositories/statement-import.repo';

// ═══════════════════════════════════════════════════════
// UPLOAD (Preview-First — no commission mutations)
// ═══════════════════════════════════════════════════════

export async function uploadStatementService(
    user: AppUser,
    input: Omit<StatementBatchInput, 'uploaded_by_user_id' | 'organization_id'> & { organization_id?: string }
): Promise<StatementBatchDto> {
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        throw new ApiErrorResponse('Only operational staff can upload carrier statements.', AppErrorCodes.FORBIDDEN, 403);
    }

    return await withDbSessionContext(user, async (client) => {
        const batch = await createStatementBatch(client, {
            ...input,
            organization_id: input.organization_id || user.organization_id || '',
            uploaded_by_user_id: user.id
        });

        await writeAuditLog(
            client, user.id,
            'STATEMENT_UPLOADED', 'COMMISSION', batch.id,
            null,
            { batch_id: batch.id, total_rows: input.rows.length, carrier_name: input.carrier_name, statement_date: input.statement_date },
            'UI_ADMIN'
        );

        return batch;
    });
}

// ═══════════════════════════════════════════════════════
// LIST/GET
// ═══════════════════════════════════════════════════════

export async function listStatementBatchesService(
    user: AppUser,
    page: number = 1,
    pageSize: number = 25
) {
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        throw new ApiErrorResponse('Unauthorized', AppErrorCodes.FORBIDDEN, 403);
    }

    return await withDbSessionContext(user, async (client) => {
        return await listStatementBatches(
            client,
            user.organization_id || '',
            page,
            pageSize
        );
    });
}

export async function getStatementBatchService(user: AppUser, batchId: string) {
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        throw new ApiErrorResponse('Unauthorized', AppErrorCodes.FORBIDDEN, 403);
    }

    return await withDbSessionContext(user, async (client) => {
        const batch = await getStatementBatch(client, batchId);
        if (!batch) throw new ApiErrorResponse('Statement batch not found', AppErrorCodes.NOT_FOUND, 404);
        
        // Org scoping
        if (batch.organization_id !== user.organization_id && user.role !== 'ADMIN') {
            throw new ApiErrorResponse('Unauthorized for this organization', AppErrorCodes.FORBIDDEN, 403);
        }

        return batch;
    });
}

export async function listStatementRowsService(
    user: AppUser,
    batchId: string,
    statusFilter?: string,
    page: number = 1,
    pageSize: number = 50
) {
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        throw new ApiErrorResponse('Unauthorized', AppErrorCodes.FORBIDDEN, 403);
    }

    return await withDbSessionContext(user, async (client) => {
        // Verify batch exists and is org-scoped
        const batch = await getStatementBatch(client, batchId);
        if (!batch) throw new ApiErrorResponse('Statement batch not found', AppErrorCodes.NOT_FOUND, 404);
        if (batch.organization_id !== user.organization_id && user.role !== 'ADMIN') {
            throw new ApiErrorResponse('Unauthorized for this organization', AppErrorCodes.FORBIDDEN, 403);
        }

        return await listStatementRows(client, batchId, statusFilter, page, pageSize);
    });
}
