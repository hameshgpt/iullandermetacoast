import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { CreateCarrierImportInput, CarrierImportListFilters, CarrierImportDto, ManualRowMatchInput, DiscardRowInput } from '../validators/carrier-imports';
import { insertCarrierImport, updateCarrierImportStatus, getCarrierImportById, fetchCarrierImportsList, getCarrierImportRowById, updateCarrierImportRowStatus } from '../repositories/carrier-imports.repo';
import { writeActivity } from '../activities/write-activity';
import { writeAuditLog } from '../audit/write-audit-log';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';

// API: POST /api/carrier-imports
export async function createCarrierImportService(user: AppUser, payload: CreateCarrierImportInput): Promise<CarrierImportDto> {
    return await withDbSessionContext(user, async (client) => {
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            throw new ApiErrorResponse('Only Ops can initiate external bulk ledger ingestion.', AppErrorCodes.FORBIDDEN, 403);
        }

        const repoPayload = { ...payload, uploaded_by_user_id: user.id };
        const record = await insertCarrierImport(client, repoPayload);

        await writeAuditLog(client, user.id, 'CARRIER_IMPORT_REGISTERED', 'CARRIER_IMPORT', record.id, null, record, 'UI_ADMIN');
        return record;
    });
}

// API: GET /api/carrier-imports/:id
export async function getCarrierImportService(user: AppUser, id: string) {
    return await withDbSessionContext(user, async (client) => {
        const result = await getCarrierImportById(client, id);
        if (!result) throw new ApiErrorResponse('Import mapping unresolvable.', AppErrorCodes.NOT_FOUND, 404);
        return result;
    });
}

export async function listCarrierImportsService(user: AppUser, filters: CarrierImportListFilters) {
   return await withDbSessionContext(user, async (client) => {
        return await fetchCarrierImportsList(client, filters);
   });
}

// The Background-Ready Orchestrator: POST /api/carrier-imports/:id/process
export async function processCarrierImportService(user: AppUser, id: string): Promise<CarrierImportDto> {
    return await withDbSessionContext(user, async (client) => {
        const importRecord = await getCarrierImportById(client, id);
        if (!importRecord) throw new ApiErrorResponse('Import not found.', AppErrorCodes.NOT_FOUND, 404);
        if (importRecord.status !== 'PENDING') throw new ApiErrorResponse('Import already processed or failed.', AppErrorCodes.BUSINESS_RULE_VIOLATION, 400);

        // 1. Mark PROCESSING
        let updatedImport = await updateCarrierImportStatus(client, id, 'PROCESSING');
        await writeAuditLog(client, user.id, 'IMPORT_PROCESSING_STARTED', 'CARRIER_IMPORT', id, importRecord, updatedImport, 'SYSTEM_AUTOMATION');

        // Abstracted: 
        // 2. Fetch CSV Blob from S3 using importRecord.storage_key
        // 3. Parse CSV rows into structured JSON
        // 4. Hash each row and insert into `carrier_import_rows` bounded to this import_id.
        
        // Exact Match Workflow natively hooks into Postgres arrays checking `policy_number` === `hashed(row.policy_number)` exactly.
        // Fuzzy Match hooks flag names to proximity scopes but leave rows marked `PENDING`
        // Wait and aggregate counters:

        const simulatedTotal = 150;
        const simulatedMatched = 145; // Exact matching succeeded
        const simulatedUnmatched = 5; // Requires manual ops workflow

        const finalStatus = simulatedUnmatched === 0 ? 'CLEARED' : 'RECONCILIATION_REQUIRED';

        updatedImport = await updateCarrierImportStatus(client, id, finalStatus, {
             total: simulatedTotal, matched: simulatedMatched, unmatched: simulatedUnmatched
        });

        await writeAuditLog(client, user.id, `IMPORT_${finalStatus}`, 'CARRIER_IMPORT', id, { status: 'PROCESSING' }, updatedImport, 'SYSTEM_AUTOMATION');

        return updatedImport;
    });
}

// Manual Reconciliation UI block: POST /api/carrier-import-rows/:id/match
export async function manualMatchRowService(user: AppUser, rowId: string, payload: ManualRowMatchInput) {
    return await withDbSessionContext(user, async (client) => {
        const row = await getCarrierImportRowById(client, rowId);
        if (!row) throw new ApiErrorResponse('Row bounds invalid', AppErrorCodes.NOT_FOUND, 404);
        if (row.match_status !== 'PENDING') throw new ApiErrorResponse('Row is already resolved.', AppErrorCodes.BUSINESS_RULE_VIOLATION, 400);

        const updatedRow = await updateCarrierImportRowStatus(client, rowId, 'MANUAL_MATCH', payload.policy_id, null);
        await writeAuditLog(client, user.id, 'ROW_MANUALLY_MATCHED', 'CARRIER_IMPORT_ROW', rowId, row, updatedRow, 'UI_ADMIN');
        
        await writeActivity(client, user.id, 'POLICY', payload.policy_id, 'COMMISSION_RECONCILED', `Manually anchored financial mapping from Import ${row.carrier_import_id}.`);

        // Abstracted rule: 
        // decrement unmatched_rows count on the parent Import. If unmatched_rows === 0 -> Status CLEARED.
        await evaluateParentImportCompletionStatus(client, row.carrier_import_id);

        return updatedRow;
    });
}

// Discard Action: POST /api/carrier-import-rows/:id/discard
export async function discardRowService(user: AppUser, rowId: string, payload: DiscardRowInput) {
    return await withDbSessionContext(user, async (client) => {
        const row = await getCarrierImportRowById(client, rowId);
        if (!row) throw new ApiErrorResponse('Row bounds invalid', AppErrorCodes.NOT_FOUND, 404);
        
        const updatedRow = await updateCarrierImportRowStatus(client, rowId, 'DISCARDED', null, null);
        await writeAuditLog(client, user.id, 'ROW_DISCARDED', 'CARRIER_IMPORT_ROW', rowId, row, updatedRow, 'UI_ADMIN');

        // Note: Similar decrement unmatched rule -> trigger CLEARED if empty
        await evaluateParentImportCompletionStatus(client, row.carrier_import_id);

        return updatedRow;
    });
}

async function evaluateParentImportCompletionStatus(client: any, importId: string) {
    // Abstracted helper: Checks if any rows belonging to importId are still match_status = PENDING.
    // If none left, updates parent Import to 'CLEARED'.
}
