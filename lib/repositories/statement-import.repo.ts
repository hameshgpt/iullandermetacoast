import { PoolClient } from 'pg';
import * as crypto from 'crypto';

// ═══════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════

export type StatementBatchInput = {
    organization_id: string;
    carrier_id?: string;
    carrier_name?: string;
    statement_date: string;
    statement_period?: string;
    source_filename?: string;
    uploaded_by_user_id: string;
    rows: Record<string, any>[];
};

export type StatementBatchDto = {
    id: string;
    organization_id: string;
    carrier_id: string | null;
    carrier_name: string | null;
    statement_date: string;
    statement_period: string | null;
    source_filename: string | null;
    status: string;
    total_rows: number;
    matched_rows: number;
    unmatched_rows: number;
    applied_rows: number;
    variance_rows: number;
    chargeback_rows: number;
    total_commission_amount: string;
    total_chargeback_amount: string;
    file_content_hash: string | null;
    created_at: string;
    updated_at: string;
    uploaded_by_name?: string;
};

export type StatementRowDto = {
    id: string;
    batch_id: string;
    source_row_number: number;
    raw_row_json: any;
    row_hash: string;
    carrier_name: string | null;
    policy_number: string | null;
    client_first_name: string | null;
    client_last_name: string | null;
    agent_name: string | null;
    premium_amount: string | null;
    commission_amount: string | null;
    chargeback_amount: string | null;
    statement_date: string | null;
    paid_date: string | null;
    effective_date: string | null;
    transaction_type: string | null;
    product_type: string | null;
    notes: string | null;
    match_status: string;
    match_confidence: string | null;
    match_method: string | null;
    matched_policy_commission_id: string | null;
    matched_policy_id: string | null;
    variance_amount: string | null;
    variance_reason: string | null;
    applied_at: string | null;
    applied_by_user_id: string | null;
    created_at: string;
    // Joined fields from matched commission
    matched_commission_status?: string;
    matched_agent_name?: string;
    matched_premium?: string;
    matched_paid_commission?: string;
};

// ═══════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════

function hashRow(row: Record<string, any>): string {
    return crypto.createHash('sha256').update(JSON.stringify(row)).digest('hex').substring(0, 32);
}

function hashFileContent(rows: Record<string, any>[]): string {
    return crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}

// ═══════════════════════════════════════════════════════
// BATCH OPERATIONS
// ═══════════════════════════════════════════════════════

export async function createStatementBatch(
    client: PoolClient,
    input: StatementBatchInput
): Promise<StatementBatchDto> {
    const fileHash = hashFileContent(input.rows);

    // Check idempotency: prevent re-upload of same file
    const { rows: existing } = await client.query(
        `SELECT id FROM commission_statement_batches 
         WHERE organization_id = $1 AND file_content_hash = $2`,
        [input.organization_id, fileHash]
    );
    if (existing.length > 0) {
        throw new Error(`DUPLICATE_STATEMENT_UPLOAD: This file has already been uploaded (batch ${existing[0].id})`);
    }

    // Create batch
    const { rows } = await client.query(
        `INSERT INTO commission_statement_batches 
         (organization_id, carrier_id, carrier_name, statement_date, statement_period, 
          source_filename, uploaded_by_user_id, total_rows, file_content_hash, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'UPLOADED')
         RETURNING *`,
        [
            input.organization_id,
            input.carrier_id || null,
            input.carrier_name || null,
            input.statement_date,
            input.statement_period || null,
            input.source_filename || null,
            input.uploaded_by_user_id,
            input.rows.length,
            fileHash
        ]
    );
    const batch = rows[0] as StatementBatchDto;

    // Insert rows
    for (let i = 0; i < input.rows.length; i++) {
        const raw = input.rows[i];
        const rowHash = hashRow(raw);

        // Parse common field names from carrier CSV formats
        const parsed = parseStatementRow(raw, input.carrier_name || '');

        await client.query(
            `INSERT INTO commission_statement_rows 
             (batch_id, raw_row_json, source_row_number, row_hash,
              carrier_name, policy_number, client_first_name, client_last_name,
              agent_name, premium_amount, commission_amount, chargeback_amount,
              statement_date, paid_date, effective_date, transaction_type,
              product_type, notes, match_status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'PENDING')`,
            [
                batch.id,
                JSON.stringify(raw),
                i + 1,
                rowHash,
                parsed.carrier_name || input.carrier_name || null,
                parsed.policy_number,
                parsed.client_first_name,
                parsed.client_last_name,
                parsed.agent_name,
                parsed.premium_amount,
                parsed.commission_amount,
                parsed.chargeback_amount,
                parsed.statement_date || input.statement_date,
                parsed.paid_date,
                parsed.effective_date,
                parsed.transaction_type,
                parsed.product_type,
                parsed.notes
            ]
        );
    }

    return batch;
}

export async function listStatementBatches(
    client: PoolClient,
    organizationId: string,
    page: number = 1,
    pageSize: number = 25
): Promise<{ items: StatementBatchDto[]; total: number }> {
    const offset = (page - 1) * pageSize;
    const { rows } = await client.query(
        `SELECT b.*, 
                u.first_name || ' ' || u.last_name as uploaded_by_name,
                COUNT(*) OVER() as __total
         FROM commission_statement_batches b
         LEFT JOIN users u ON b.uploaded_by_user_id = u.id
         WHERE b.organization_id = $1
         ORDER BY b.created_at DESC
         LIMIT $2 OFFSET $3`,
        [organizationId, pageSize, offset]
    );
    const total = rows.length > 0 ? parseInt(rows[0].__total, 10) : 0;
    const items = rows.map((r: any) => { const { __total, ...rest } = r; return rest as StatementBatchDto; });
    return { items, total };
}

export async function getStatementBatch(
    client: PoolClient,
    batchId: string
): Promise<StatementBatchDto | null> {
    const { rows } = await client.query(
        `SELECT b.*, u.first_name || ' ' || u.last_name as uploaded_by_name
         FROM commission_statement_batches b
         LEFT JOIN users u ON b.uploaded_by_user_id = u.id
         WHERE b.id = $1`,
        [batchId]
    );
    return (rows[0] as StatementBatchDto) || null;
}

export async function listStatementRows(
    client: PoolClient,
    batchId: string,
    statusFilter?: string,
    page: number = 1,
    pageSize: number = 50
): Promise<{ items: StatementRowDto[]; total: number; summary: any }> {
    const offset = (page - 1) * pageSize;
    const conditions = ['sr.batch_id = $1'];
    const values: any[] = [batchId];
    let idx = 2;

    if (statusFilter) {
        conditions.push(`sr.match_status = $${idx++}`);
        values.push(statusFilter);
    }

    values.push(pageSize, offset);

    const { rows } = await client.query(
        `SELECT sr.*,
                pc.commission_status as matched_commission_status,
                mu.first_name || ' ' || mu.last_name as matched_agent_name,
                pc.estimated_annual_premium::text as matched_premium,
                pc.paid_commission::text as matched_paid_commission,
                COUNT(*) OVER() as __total
         FROM commission_statement_rows sr
         LEFT JOIN policy_commissions pc ON sr.matched_policy_commission_id = pc.id
         LEFT JOIN users mu ON pc.agent_id = mu.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY sr.source_row_number ASC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        values
    );

    // Summary
    const { rows: summaryRows } = await client.query(
        `SELECT 
            COUNT(*) as total_rows,
            COUNT(*) FILTER (WHERE match_status = 'MATCHED') as matched,
            COUNT(*) FILTER (WHERE match_status = 'UNMATCHED') as unmatched,
            COUNT(*) FILTER (WHERE match_status = 'AMOUNT_VARIANCE') as variance,
            COUNT(*) FILTER (WHERE match_status = 'CHARGEBACK') as chargebacks,
            COUNT(*) FILTER (WHERE match_status = 'NEEDS_REVIEW') as needs_review,
            COUNT(*) FILTER (WHERE match_status = 'APPLIED') as applied,
            COUNT(*) FILTER (WHERE match_status = 'PENDING') as pending,
            COALESCE(SUM(commission_amount), 0)::text as total_commission,
            COALESCE(SUM(chargeback_amount), 0)::text as total_chargebacks
         FROM commission_statement_rows WHERE batch_id = $1`,
        [batchId]
    );

    const total = rows.length > 0 ? parseInt(rows[0].__total, 10) : 0;
    const items = rows.map((r: any) => { const { __total, ...rest } = r; return rest as StatementRowDto; });
    return { items, total, summary: summaryRows[0] || null };
}

export async function updateBatchRollups(client: PoolClient, batchId: string): Promise<void> {
    await client.query(
        `UPDATE commission_statement_batches SET
            matched_rows = (SELECT COUNT(*) FROM commission_statement_rows WHERE batch_id = $1 AND match_status = 'MATCHED'),
            unmatched_rows = (SELECT COUNT(*) FROM commission_statement_rows WHERE batch_id = $1 AND match_status = 'UNMATCHED'),
            applied_rows = (SELECT COUNT(*) FROM commission_statement_rows WHERE batch_id = $1 AND match_status = 'APPLIED'),
            variance_rows = (SELECT COUNT(*) FROM commission_statement_rows WHERE batch_id = $1 AND match_status = 'AMOUNT_VARIANCE'),
            chargeback_rows = (SELECT COUNT(*) FROM commission_statement_rows WHERE batch_id = $1 AND match_status = 'CHARGEBACK'),
            total_commission_amount = COALESCE((SELECT SUM(commission_amount) FROM commission_statement_rows WHERE batch_id = $1), 0),
            total_chargeback_amount = COALESCE((SELECT SUM(chargeback_amount) FROM commission_statement_rows WHERE batch_id = $1), 0),
            updated_at = NOW()
         WHERE id = $1`,
        [batchId]
    );
}

// ═══════════════════════════════════════════════════════
// CSV ROW PARSER — Normalizes common carrier CSV formats
// ═══════════════════════════════════════════════════════

function parseStatementRow(raw: Record<string, any>, carrierHint: string): {
    carrier_name: string | null;
    policy_number: string | null;
    client_first_name: string | null;
    client_last_name: string | null;
    agent_name: string | null;
    premium_amount: number | null;
    commission_amount: number | null;
    chargeback_amount: number | null;
    statement_date: string | null;
    paid_date: string | null;
    effective_date: string | null;
    transaction_type: string | null;
    product_type: string | null;
    notes: string | null;
} {
    // Normalize keys to lowercase for matching
    const norm: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw)) {
        norm[k.toLowerCase().trim().replace(/\s+/g, '_')] = v;
    }

    const findField = (...keys: string[]): string | null => {
        for (const key of keys) {
            if (norm[key] !== undefined && norm[key] !== null && String(norm[key]).trim() !== '') {
                return String(norm[key]).trim();
            }
        }
        return null;
    };

    const parseAmount = (...keys: string[]): number | null => {
        const val = findField(...keys);
        if (!val) return null;
        const cleaned = val.replace(/[$,\s]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? null : num;
    };

    const parseDate = (...keys: string[]): string | null => {
        const val = findField(...keys);
        if (!val) return null;
        try {
            const d = new Date(val);
            if (isNaN(d.getTime())) return null;
            return d.toISOString().split('T')[0];
        } catch {
            return null;
        }
    };

    // Split client name into first/last
    const clientName = findField('client_name', 'insured_name', 'insured', 'name', 'policyholder');
    let clientFirst: string | null = null;
    let clientLast: string | null = null;
    if (clientName) {
        const parts = clientName.split(/[\s,]+/).filter(Boolean);
        if (parts.length >= 2) {
            // Handle "Last, First" format
            if (clientName.includes(',')) {
                clientLast = parts[0];
                clientFirst = parts.slice(1).join(' ');
            } else {
                clientFirst = parts[0];
                clientLast = parts.slice(1).join(' ');
            }
        } else {
            clientLast = parts[0] || null;
        }
    } else {
        clientFirst = findField('client_first_name', 'first_name', 'insured_first');
        clientLast = findField('client_last_name', 'last_name', 'insured_last');
    }

    return {
        carrier_name: findField('carrier', 'carrier_name', 'company', 'insurance_company') || carrierHint || null,
        policy_number: findField('policy_number', 'policy_no', 'policy_num', 'policy', 'contract_number', 'certificate_number'),
        client_first_name: clientFirst,
        client_last_name: clientLast,
        agent_name: findField('agent', 'agent_name', 'writing_agent', 'producer', 'producer_name'),
        premium_amount: parseAmount('premium', 'annual_premium', 'premium_amount', 'ap', 'annualized_premium'),
        commission_amount: parseAmount('commission', 'commission_amount', 'comm_amount', 'agent_commission', 'earned_commission'),
        chargeback_amount: parseAmount('chargeback', 'chargeback_amount', 'debit', 'charge_back'),
        statement_date: parseDate('statement_date', 'stmt_date', 'period_date'),
        paid_date: parseDate('paid_date', 'payment_date', 'pay_date', 'date_paid'),
        effective_date: parseDate('effective_date', 'eff_date', 'policy_date', 'issue_date'),
        transaction_type: findField('transaction_type', 'trans_type', 'type', 'entry_type'),
        product_type: findField('product', 'product_type', 'plan', 'plan_type', 'coverage_type'),
        notes: findField('notes', 'memo', 'comments', 'remarks')
    };
}
