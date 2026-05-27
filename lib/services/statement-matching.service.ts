import { PoolClient } from 'pg';
import { writeAuditLog } from '../audit/write-audit-log';
import { updateBatchRollups } from '../repositories/statement-import.repo';

// ═══════════════════════════════════════════════════════
// MATCHING ENGINE
// Conservative: only auto-match high-confidence rows.
// Everything else goes to NEEDS_REVIEW for manual resolution.
// ═══════════════════════════════════════════════════════

export type MatchResult = {
    statement_row_id: string;
    match_status: 'MATCHED' | 'UNMATCHED' | 'AMOUNT_VARIANCE' | 'DUPLICATE' | 'CHARGEBACK' | 'NEEDS_REVIEW';
    match_confidence: 'EXACT' | 'HIGH' | 'MEDIUM' | 'LOW' | null;
    match_method: string | null;
    matched_policy_commission_id: string | null;
    matched_policy_id: string | null;
    variance_amount: number | null;
    variance_reason: string | null;
};

// ═══════════════════════════════════════════════════════
// MAIN: Run matching on a batch
// ═══════════════════════════════════════════════════════

export async function runMatchingForBatch(
    client: PoolClient,
    batchId: string,
    organizationId: string,
    actorUserId: string
): Promise<{ totalProcessed: number; matched: number; unmatched: number; variance: number; chargebacks: number; needsReview: number }> {
    // 1. Update batch status to MATCHING
    await client.query(
        `UPDATE commission_statement_batches SET status = 'MATCHING', updated_at = NOW() WHERE id = $1`,
        [batchId]
    );

    // 2. Fetch all pending rows
    const { rows: pendingRows } = await client.query(
        `SELECT * FROM commission_statement_rows WHERE batch_id = $1 AND match_status = 'PENDING' ORDER BY source_row_number`,
        [batchId]
    );

    let matched = 0, unmatched = 0, variance = 0, chargebacks = 0, needsReview = 0;

    for (const row of pendingRows) {
        const result = await matchSingleRow(client, row, organizationId);

        // Persist match result
        await client.query(
            `UPDATE commission_statement_rows SET
                match_status = $2,
                match_confidence = $3,
                match_method = $4,
                matched_policy_commission_id = $5,
                matched_policy_id = $6,
                variance_amount = $7,
                variance_reason = $8,
                updated_at = NOW()
             WHERE id = $1`,
            [
                row.id,
                result.match_status,
                result.match_confidence,
                result.match_method,
                result.matched_policy_commission_id,
                result.matched_policy_id,
                result.variance_amount,
                result.variance_reason
            ]
        );

        switch (result.match_status) {
            case 'MATCHED': matched++; break;
            case 'UNMATCHED': unmatched++; break;
            case 'AMOUNT_VARIANCE': variance++; break;
            case 'CHARGEBACK': chargebacks++; break;
            case 'NEEDS_REVIEW': needsReview++; break;
        }
    }

    // 3. Update batch rollups and status
    await updateBatchRollups(client, batchId);
    await client.query(
        `UPDATE commission_statement_batches SET status = 'PREVIEW_READY', updated_at = NOW() WHERE id = $1`,
        [batchId]
    );

    // 4. Audit
    await writeAuditLog(
        client, actorUserId,
        'STATEMENT_MATCHED', 'COMMISSION', batchId,
        null,
        { matched, unmatched, variance, chargebacks, needsReview, total: pendingRows.length },
        'UI_ADMIN'
    );

    return { totalProcessed: pendingRows.length, matched, unmatched, variance, chargebacks, needsReview };
}

// ═══════════════════════════════════════════════════════
// SINGLE ROW MATCHER — Priority chain
// ═══════════════════════════════════════════════════════

async function matchSingleRow(
    client: PoolClient,
    row: any,
    organizationId: string
): Promise<MatchResult> {
    const base: Partial<MatchResult> = {
        statement_row_id: row.id,
        matched_policy_commission_id: null,
        matched_policy_id: null,
        variance_amount: null,
        variance_reason: null
    };

    // Skip rows with no policy number and no client info
    if (!row.policy_number && !row.client_last_name) {
        return {
            ...base,
            match_status: 'UNMATCHED',
            match_confidence: null,
            match_method: 'NO_IDENTIFIERS'
        } as MatchResult;
    }

    // Priority 1: Exact carrier + exact policy number
    if (row.policy_number && row.carrier_name) {
        const match = await findByCarrierAndPolicy(client, row.carrier_name, row.policy_number, organizationId);
        if (match) {
            return buildMatchResult(base, match, row, 'EXACT_CARRIER_POLICY', 'EXACT');
        }
    }

    // Priority 2: Exact policy number only (if unique)
    if (row.policy_number) {
        const match = await findByPolicyNumberOnly(client, row.policy_number, organizationId);
        if (match) {
            return buildMatchResult(base, match, row, 'EXACT_POLICY_ONLY', 'HIGH');
        }
    }

    // Priority 3: Normalized client name + carrier + close/effective date
    if (row.client_last_name && row.carrier_name) {
        const match = await findByClientAndCarrier(client, row.client_first_name, row.client_last_name, row.carrier_name, row.effective_date, organizationId);
        if (match) {
            return buildMatchResult(base, match, row, 'CLIENT_CARRIER_DATE', 'MEDIUM');
        }
    }

    // Priority 4+: Lower confidence → always NEEDS_REVIEW
    // (Phone matching, amount/date fuzzy matching not implemented — these should go to manual review)

    return {
        ...base,
        match_status: 'UNMATCHED',
        match_confidence: null,
        match_method: 'NO_MATCH_FOUND'
    } as MatchResult;
}

// ═══════════════════════════════════════════════════════
// MATCH BUILDERS
// ═══════════════════════════════════════════════════════

function buildMatchResult(
    base: Partial<MatchResult>,
    match: { commission_id: string; policy_id: string; commission_status: string; paid_commission: number; agent_commission_amount: number },
    row: any,
    method: string,
    confidence: 'EXACT' | 'HIGH' | 'MEDIUM' | 'LOW'
): MatchResult {
    // Check for chargeback transaction
    if (row.transaction_type && /chargeback|charge.?back|reversal|debit/i.test(row.transaction_type)) {
        return {
            ...base,
            match_status: 'CHARGEBACK',
            match_confidence: confidence,
            match_method: method,
            matched_policy_commission_id: match.commission_id,
            matched_policy_id: match.policy_id,
            variance_amount: row.chargeback_amount ? parseFloat(row.chargeback_amount) : null,
            variance_reason: 'CHARGEBACK_TRANSACTION'
        } as MatchResult;
    }

    // Check for amount variance
    if (row.commission_amount && match.agent_commission_amount) {
        const statementAmt = parseFloat(row.commission_amount);
        const systemAmt = parseFloat(String(match.agent_commission_amount));

        if (!isNaN(statementAmt) && !isNaN(systemAmt) && Math.abs(statementAmt - systemAmt) > 0.01) {
            return {
                ...base,
                match_status: 'AMOUNT_VARIANCE',
                match_confidence: confidence,
                match_method: method,
                matched_policy_commission_id: match.commission_id,
                matched_policy_id: match.policy_id,
                variance_amount: Math.round((statementAmt - systemAmt) * 100) / 100,
                variance_reason: `Statement: $${statementAmt.toFixed(2)} vs System: $${systemAmt.toFixed(2)}`
            } as MatchResult;
        }
    }

    return {
        ...base,
        match_status: 'MATCHED',
        match_confidence: confidence,
        match_method: method,
        matched_policy_commission_id: match.commission_id,
        matched_policy_id: match.policy_id
    } as MatchResult;
}

// ═══════════════════════════════════════════════════════
// LOOKUP QUERIES
// ═══════════════════════════════════════════════════════

async function findByCarrierAndPolicy(
    client: PoolClient,
    carrierName: string,
    policyNumber: string,
    organizationId: string
): Promise<{ commission_id: string; policy_id: string; commission_status: string; paid_commission: number; agent_commission_amount: number } | null> {
    const { rows } = await client.query(
        `SELECT pc.id as commission_id, p.id as policy_id, pc.commission_status, 
                pc.paid_commission, pc.agent_commission_amount
         FROM policy_commissions pc
         JOIN policies p ON pc.policy_id = p.id
         JOIN applications a ON p.application_id = a.id
         LEFT JOIN carriers c ON a.previous_carrier_id = c.id OR a.carrier_id = c.id
         WHERE (p.policy_number = $1 OR p.policy_number = $4)
           AND (c.name ILIKE $2 OR c.name ILIKE $3)
           AND pc.organization_id = $5
           AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
         LIMIT 1`,
        [policyNumber, `%${carrierName}%`, carrierName, policyNumber.trim(), organizationId]
    );
    return rows[0] || null;
}

async function findByPolicyNumberOnly(
    client: PoolClient,
    policyNumber: string,
    organizationId: string
): Promise<{ commission_id: string; policy_id: string; commission_status: string; paid_commission: number; agent_commission_amount: number } | null> {
    const { rows } = await client.query(
        `SELECT pc.id as commission_id, p.id as policy_id, pc.commission_status,
                pc.paid_commission, pc.agent_commission_amount
         FROM policy_commissions pc
         JOIN policies p ON pc.policy_id = p.id
         WHERE (p.policy_number = $1 OR p.policy_number = $2)
           AND pc.organization_id = $3
           AND (pc.is_test_data IS NULL OR pc.is_test_data = false)`,
        [policyNumber, policyNumber.trim(), organizationId]
    );
    // Only auto-match if exactly 1 result (unique match)
    if (rows.length === 1) return rows[0];
    return null;
}

async function findByClientAndCarrier(
    client: PoolClient,
    firstName: string | null,
    lastName: string,
    carrierName: string,
    effectiveDate: string | null,
    organizationId: string
): Promise<{ commission_id: string; policy_id: string; commission_status: string; paid_commission: number; agent_commission_amount: number } | null> {
    const conditions = [
        `c.last_name ILIKE $1`,
        `(car.name ILIKE $2 OR car.name ILIKE $3)`,
        `pc.organization_id = $4`,
        `(pc.is_test_data IS NULL OR pc.is_test_data = false)`
    ];
    const values: any[] = [lastName.trim(), `%${carrierName}%`, carrierName, organizationId];
    let idx = 5;

    if (firstName) {
        conditions.push(`c.first_name ILIKE $${idx++}`);
        values.push(firstName.trim());
    }

    if (effectiveDate) {
        conditions.push(`p.effective_date = $${idx++}`);
        values.push(effectiveDate);
    }

    const { rows } = await client.query(
        `SELECT pc.id as commission_id, p.id as policy_id, pc.commission_status,
                pc.paid_commission, pc.agent_commission_amount
         FROM policy_commissions pc
         JOIN policies p ON pc.policy_id = p.id
         JOIN clients c ON p.client_id = c.id
         JOIN applications a ON p.application_id = a.id
         LEFT JOIN carriers car ON a.previous_carrier_id = car.id OR a.carrier_id = car.id
         WHERE ${conditions.join(' AND ')}`,
        values
    );

    // Only auto-match if exactly 1 result
    if (rows.length === 1) return rows[0];
    return null;
}

// ═══════════════════════════════════════════════════════
// APPLY SELECTED MATCHES
// Does NOT apply unless explicitly called with row IDs.
// Full pre-apply safety guards enforced.
// ═══════════════════════════════════════════════════════

export interface ApplyOptions {
    /** Must be true to apply AMOUNT_VARIANCE rows. ADMIN must explicitly force-approve variance rows. */
    force_approve_variance?: boolean;
}

export async function applySelectedMatches(
    client: PoolClient,
    batchId: string,
    statementRowIds: string[],
    actorUserId: string,
    organizationId: string,
    options: ApplyOptions = {}
): Promise<{ applied: number; skipped: number; errors: string[] }> {
    let applied = 0;
    let skipped = 0;
    const errors: string[] = [];

    // ───── GUARD 1: Batch must belong to same organization ─────
    const { rows: [batch] } = await client.query(
        `SELECT organization_id FROM commission_statement_batches WHERE id = $1`,
        [batchId]
    );
    if (!batch) {
        return { applied: 0, skipped: statementRowIds.length, errors: ['Batch not found'] };
    }
    if (batch.organization_id !== organizationId) {
        return { applied: 0, skipped: statementRowIds.length, errors: ['SECURITY: Batch does not belong to your organization'] };
    }

    for (const rowId of statementRowIds) {
        // ───── GUARD 2: Row must belong to this batch ─────
        const { rows: [row] } = await client.query(
            `SELECT * FROM commission_statement_rows WHERE id = $1 AND batch_id = $2`,
            [rowId, batchId]
        );

        if (!row) {
            errors.push(`Row ${rowId} not found in batch`);
            skipped++;
            continue;
        }

        // ───── GUARD 3: Row must not already be APPLIED ─────
        if (row.applied_at || row.match_status === 'APPLIED') {
            errors.push(`Row ${rowId} has status ${row.match_status} — cannot apply`);
            skipped++;
            continue;
        }

        // ───── GUARD 4: Row must have MATCHED or approved match status ─────
        if (!['MATCHED', 'AMOUNT_VARIANCE', 'CHARGEBACK'].includes(row.match_status)) {
            errors.push(`Row ${rowId} has status ${row.match_status} — cannot apply`);
            skipped++;
            continue;
        }

        // ───── GUARD 5: Amount variance rows require explicit force-approval ─────
        if (row.match_status === 'AMOUNT_VARIANCE' && !options.force_approve_variance) {
            errors.push(`Row ${rowId} has AMOUNT_VARIANCE ($${row.variance_amount}) — requires force_approve_variance=true`);
            skipped++;
            continue;
        }

        if (!row.matched_policy_commission_id) {
            errors.push(`Row ${rowId} has no matched commission`);
            skipped++;
            continue;
        }

        // ───── GUARD 6: Target commission must belong to same organization ─────
        const { rows: [targetComm] } = await client.query(
            `SELECT id, organization_id FROM policy_commissions WHERE id = $1`,
            [row.matched_policy_commission_id]
        );
        if (!targetComm) {
            errors.push(`Row ${rowId}: target commission ${row.matched_policy_commission_id} not found`);
            skipped++;
            continue;
        }
        if (targetComm.organization_id !== organizationId) {
            errors.push(`SECURITY: Row ${rowId}: target commission belongs to different organization`);
            skipped++;
            continue;
        }

        // ───── All guards passed — build update ─────
        const updates: string[] = [];
        const values: any[] = [row.matched_policy_commission_id];
        let idx = 2;

        // Apply carrier statement date
        if (row.statement_date || row.paid_date) {
            updates.push(`carrier_statement_date = $${idx++}`);
            values.push(row.statement_date || row.paid_date);
        }

        // For chargebacks, set commission status
        if (row.match_status === 'CHARGEBACK') {
            updates.push(`commission_status = 'CHARGEBACK'`);
            if (row.chargeback_amount) {
                updates.push(`paid_commission = $${idx++}`);
                values.push(row.chargeback_amount);
            }
        } else {
            // For matched/variance: confirm commission amount from statement
            if (row.commission_amount && parseFloat(row.commission_amount) > 0) {
                updates.push(`confirmed_commission_amount = $${idx++}`);
                values.push(row.commission_amount);
                updates.push(`payment_confirmed_at = NOW()`);
                updates.push(`payment_confirmed_by = $${idx++}`);
                values.push(actorUserId);
            }

            // Mark as paid if statement shows payment
            if (row.paid_date) {
                updates.push(`commission_status = 'PAID'`);
                if (row.commission_amount) {
                    updates.push(`paid_commission = $${idx++}`);
                    values.push(row.commission_amount);
                }
            }
        }

        // Always tag commission source
        updates.push(`commission_source = 'CARRIER_STATEMENT_IMPORTED'`);
        updates.push(`updated_at = NOW()`);

        // Resolve review if applicable
        updates.push(`reconciliation_status = 'COMMISSION_CONFIRMED'`);

        if (updates.length > 2) { // More than just source + updated_at
            // Fetch old values for audit
            const { rows: [oldCommission] } = await client.query(
                `SELECT * FROM policy_commissions WHERE id = $1`, [row.matched_policy_commission_id]
            );

            await client.query(
                `UPDATE policy_commissions SET ${updates.join(', ')} WHERE id = $1`,
                values
            );

            // Write audit log
            const { rows: [newCommission] } = await client.query(
                `SELECT * FROM policy_commissions WHERE id = $1`, [row.matched_policy_commission_id]
            );

            await writeAuditLog(
                client, actorUserId,
                'STATEMENT_APPLIED', 'COMMISSION', row.matched_policy_commission_id,
                oldCommission, newCommission,
                'UI_ADMIN',
                null, organizationId, null, null,
                { statement_batch_id: batchId, statement_row_id: rowId, match_method: row.match_method, force_approved_variance: row.match_status === 'AMOUNT_VARIANCE' }
            );
        }

        // Mark statement row as applied
        await client.query(
            `UPDATE commission_statement_rows SET 
                match_status = 'APPLIED', applied_at = NOW(), applied_by_user_id = $2,
                dedupe_key = $3, updated_at = NOW()
             WHERE id = $1`,
            [rowId, actorUserId, `${batchId}:${row.matched_policy_commission_id}:${row.row_hash}`]
        );

        applied++;
    }

    // Update batch rollups
    await updateBatchRollups(client, batchId);

    // Check if all rows are processed
    const { rows: [status] } = await client.query(
        `SELECT COUNT(*) FILTER (WHERE match_status NOT IN ('APPLIED', 'SKIPPED')) as remaining
         FROM commission_statement_rows WHERE batch_id = $1`,
        [batchId]
    );
    const newStatus = parseInt(status.remaining) === 0 ? 'FULLY_APPLIED' : 'PARTIALLY_APPLIED';
    await client.query(
        `UPDATE commission_statement_batches SET status = $2, updated_at = NOW() WHERE id = $1`,
        [batchId, newStatus]
    );

    // Audit the application event
    await writeAuditLog(
        client, actorUserId,
        'STATEMENT_MATCHES_APPLIED', 'COMMISSION', batchId,
        null, { applied, skipped, errors: errors.length },
        'UI_ADMIN',
        null, organizationId
    );

    return { applied, skipped, errors };
}

// ═══════════════════════════════════════════════════════
// MANUAL MATCH — Admin manually assigns a statement row
// to a specific policy commission.
// ═══════════════════════════════════════════════════════

export async function manualMatchRow(
    client: PoolClient,
    statementRowId: string,
    policyCommissionId: string,
    actorUserId: string,
    organizationId: string
): Promise<{ success: boolean; error?: string }> {
    const { rows: [row] } = await client.query(
        `SELECT sr.*, b.organization_id as batch_org_id
         FROM commission_statement_rows sr
         JOIN commission_statement_batches b ON sr.batch_id = b.id
         WHERE sr.id = $1`,
        [statementRowId]
    );

    if (!row) return { success: false, error: 'Statement row not found' };
    if (row.batch_org_id !== organizationId) return { success: false, error: 'SECURITY: Row does not belong to your organization' };
    if (row.applied_at) return { success: false, error: 'Row already applied' };

    // Verify target commission exists and belongs to org
    const { rows: [comm] } = await client.query(
        `SELECT id, organization_id, agent_commission_amount FROM policy_commissions WHERE id = $1`,
        [policyCommissionId]
    );
    if (!comm) return { success: false, error: 'Target commission not found' };
    if (comm.organization_id !== organizationId) return { success: false, error: 'SECURITY: Commission does not belong to your organization' };

    // Check for amount variance
    let matchStatus = 'MATCHED';
    let varianceAmount = null;
    let varianceReason = null;
    if (row.commission_amount && comm.agent_commission_amount) {
        const diff = parseFloat(row.commission_amount) - parseFloat(comm.agent_commission_amount);
        if (Math.abs(diff) > 0.01) {
            matchStatus = 'AMOUNT_VARIANCE';
            varianceAmount = Math.round(diff * 100) / 100;
            varianceReason = `Statement: $${parseFloat(row.commission_amount).toFixed(2)} vs System: $${parseFloat(comm.agent_commission_amount).toFixed(2)}`;
        }
    }

    await client.query(
        `UPDATE commission_statement_rows SET
            match_status = $2, match_confidence = 'EXACT', match_method = 'MANUAL_ADMIN',
            matched_policy_commission_id = $3, matched_policy_id = NULL,
            variance_amount = $4, variance_reason = $5, updated_at = NOW()
         WHERE id = $1`,
        [statementRowId, matchStatus, policyCommissionId, varianceAmount, varianceReason]
    );

    await writeAuditLog(
        client, actorUserId,
        'STATEMENT_MANUAL_MATCH', 'COMMISSION', statementRowId,
        null,
        { statement_row_id: statementRowId, matched_commission_id: policyCommissionId, match_status: matchStatus, variance: varianceAmount },
        'UI_ADMIN',
        null, organizationId
    );

    return { success: true };
}

// ═══════════════════════════════════════════════════════
// IGNORE ROW — Admin skips a statement row from processing
// ═══════════════════════════════════════════════════════

export async function ignoreStatementRow(
    client: PoolClient,
    statementRowId: string,
    reason: string,
    actorUserId: string,
    organizationId: string
): Promise<{ success: boolean; error?: string }> {
    const { rows: [row] } = await client.query(
        `SELECT sr.*, b.organization_id as batch_org_id
         FROM commission_statement_rows sr
         JOIN commission_statement_batches b ON sr.batch_id = b.id
         WHERE sr.id = $1`,
        [statementRowId]
    );

    if (!row) return { success: false, error: 'Statement row not found' };
    if (row.batch_org_id !== organizationId) return { success: false, error: 'SECURITY: Row does not belong to your organization' };
    if (row.applied_at) return { success: false, error: 'Row already applied — cannot ignore' };

    await client.query(
        `UPDATE commission_statement_rows SET
            match_status = 'SKIPPED', notes = $2, updated_at = NOW()
         WHERE id = $1`,
        [statementRowId, reason]
    );

    await updateBatchRollups(client, row.batch_id);

    await writeAuditLog(
        client, actorUserId,
        'STATEMENT_ROW_IGNORED', 'COMMISSION', statementRowId,
        null,
        { statement_row_id: statementRowId, batch_id: row.batch_id, reason },
        'UI_ADMIN',
        null, organizationId
    );

    return { success: true };
}

// ═══════════════════════════════════════════════════════
// LOG DISCREPANCY — Admin flags a variance or problem
// ═══════════════════════════════════════════════════════

export async function logDiscrepancy(
    client: PoolClient,
    statementRowId: string,
    discrepancyType: string,
    notes: string,
    actorUserId: string,
    organizationId: string
): Promise<{ success: boolean; error?: string }> {
    const { rows: [row] } = await client.query(
        `SELECT sr.*, b.organization_id as batch_org_id
         FROM commission_statement_rows sr
         JOIN commission_statement_batches b ON sr.batch_id = b.id
         WHERE sr.id = $1`,
        [statementRowId]
    );

    if (!row) return { success: false, error: 'Statement row not found' };
    if (row.batch_org_id !== organizationId) return { success: false, error: 'SECURITY: Row does not belong to your organization' };

    await client.query(
        `UPDATE commission_statement_rows SET
            match_status = 'NEEDS_REVIEW', notes = $2, updated_at = NOW()
         WHERE id = $1`,
        [statementRowId, `[${discrepancyType}] ${notes}`]
    );

    await writeAuditLog(
        client, actorUserId,
        'STATEMENT_DISCREPANCY', 'COMMISSION', statementRowId,
        null,
        { statement_row_id: statementRowId, batch_id: row.batch_id, discrepancy_type: discrepancyType, notes },
        'UI_ADMIN',
        null, organizationId
    );

    // If matched to a commission, also flag the commission for review
    if (row.matched_policy_commission_id) {
        await client.query(
            `UPDATE policy_commissions SET
                has_discrepancy = true, reconciliation_status = 'RECONCILIATION_NEEDED', updated_at = NOW()
             WHERE id = $1`,
            [row.matched_policy_commission_id]
        );

        await writeAuditLog(
            client, actorUserId,
            'COMMISSION_RECONCILIATION_UPDATE', 'COMMISSION', row.matched_policy_commission_id,
            null,
            { reconciliation_status: 'RECONCILIATION_NEEDED', triggered_by_statement_row: statementRowId, discrepancy_type: discrepancyType, notes },
            'UI_ADMIN',
            null, organizationId
        );
    }

    return { success: true };
}
