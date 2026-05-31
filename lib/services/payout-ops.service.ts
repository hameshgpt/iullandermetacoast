import { pool } from '../db/pool';

export class PayoutOpsService {
    
    // ==========================================
    // BATCH MANAGEMENT
    // ==========================================

    static async createPayoutBatch(data: {
        organization_id: string | null;
        pay_period_id: string | null;
        batch_type: 'PRODUCER' | 'AGENCY' | 'MIXED';
        title: string;
        description: string | null;
        created_by_user_id: string;
    }) {
        const res = await pool.query(`
            INSERT INTO payout_batches (
                organization_id, pay_period_id, batch_type, status,
                title, description, created_by_user_id
            ) VALUES ($1, $2, $3, 'DRAFT', $4, $5, $6)
            RETURNING *
        `, [
            data.organization_id, data.pay_period_id, data.batch_type,
            data.title, data.description, data.created_by_user_id
        ]);
        return res.rows[0];
    }

    static async listPayoutBatches(filters: { organization_id?: string; status?: string; limit?: number; offset?: number }) {
        let query = `
            SELECT b.*, 
                   u.first_name as creator_first, u.last_name as creator_last,
                   (SELECT COUNT(*) FROM payout_batch_items WHERE payout_batch_id = b.id) as item_count,
                   (SELECT COALESCE(SUM(expected_amount), 0) FROM payout_batch_items WHERE payout_batch_id = b.id) as total_expected_amount,
                   (SELECT COALESCE(SUM(approved_amount), 0) FROM payout_batch_items WHERE payout_batch_id = b.id) as total_approved_amount,
                   (SELECT COALESCE(SUM(paid_amount), 0) FROM payout_batch_items WHERE payout_batch_id = b.id) as total_paid_amount
            FROM payout_batches b
            LEFT JOIN users u ON b.created_by_user_id = u.id
            WHERE 1=1
        `;
        const params: any[] = [];
        
        if (filters.organization_id) {
            params.push(filters.organization_id);
            query += ` AND b.organization_id = $${params.length}`;
        }
        
        if (filters.status) {
            params.push(filters.status);
            query += ` AND b.status = $${params.length}`;
        }

        query += ` ORDER BY b.created_at DESC`;
        
        if (filters.limit) {
            params.push(filters.limit);
            query += ` LIMIT $${params.length}`;
        }
        if (filters.offset) {
            params.push(filters.offset);
            query += ` OFFSET $${params.length}`;
        }

        const res = await pool.query(query, params);
        
        const countQuery = `SELECT COUNT(*) FROM payout_batches WHERE 1=1 ` + (filters.organization_id ? ` AND organization_id = $1` : '') + (filters.status ? ` AND status = $${filters.organization_id ? 2 : 1}` : '');
        const countParams = [];
        if (filters.organization_id) countParams.push(filters.organization_id);
        if (filters.status) countParams.push(filters.status);
        
        const countRes = await pool.query(countQuery, countParams);

        return {
            batches: res.rows,
            total_count: parseInt(countRes.rows[0].count, 10),
            has_more: parseInt(countRes.rows[0].count, 10) > (filters.offset || 0) + (filters.limit || 50)
        };
    }

    static async getPayoutBatchDetail(id: string) {
        const batchRes = await pool.query(`
            SELECT b.*, 
                   u.first_name as creator_first, u.last_name as creator_last,
                   a.first_name as approver_first, a.last_name as approver_last
            FROM payout_batches b
            LEFT JOIN users u ON b.created_by_user_id = u.id
            LEFT JOIN users a ON b.approved_by_user_id = a.id
            WHERE b.id = $1
        `, [id]);

        if (!batchRes.rows[0]) return null;
        const batch = batchRes.rows[0];

        const itemsRes = await pool.query(`
            SELECT i.*, 
                   COALESCE(pu.first_name || ' ' || pu.last_name, org.name) as payee_name
            FROM payout_batch_items i
            LEFT JOIN users pu ON i.payee_user_id = pu.id
            LEFT JOIN organizations org ON i.payee_organization_id = org.id
            WHERE i.payout_batch_id = $1
            ORDER BY i.created_at DESC
        `, [id]);

        batch.items = itemsRes.rows;
        
        // Also load disbursements explicitly linked to this batch
        const disbRes = await pool.query(`
            SELECT d.*, 
                   COALESCE(pu.first_name || ' ' || pu.last_name, org.name) as paid_to_display_name,
                   (SELECT COALESCE(SUM(allocated_amount), 0) FROM disbursement_allocations WHERE disbursement_id = d.id) as total_allocated
            FROM disbursements d
            LEFT JOIN users pu ON d.paid_to_user_id = pu.id
            LEFT JOIN organizations org ON d.paid_to_organization_id = org.id
            WHERE d.payout_batch_id = $1
            ORDER BY d.paid_at DESC
        `, [id]);
        
        batch.disbursements = disbRes.rows;
        
        // Load reconciliation entries for items in this batch
        const reconRes = await pool.query(`
            SELECT r.*,
                   u.first_name || ' ' || u.last_name as creator_name
            FROM cash_reconciliation_entries r
            JOIN payout_batch_items pbi ON r.payout_batch_item_id = pbi.id
            LEFT JOIN users u ON r.created_by_user_id = u.id
            WHERE pbi.payout_batch_id = $1
            ORDER BY r.created_at DESC
        `, [id]);
        
        batch.reconciliation_entries = reconRes.rows;

        return batch;
    }

    // ==========================================
    // BATCH GENERATION (LOCKED STATEMENTS)
    // ==========================================

    static async generateBatchItemsFromLockedStatements(batchId: string, statementIds: string[], type: 'PRODUCER' | 'AGENCY') {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const batchRes = await client.query('SELECT * FROM payout_batches WHERE id = $1 FOR UPDATE', [batchId]);
            if (!batchRes.rows[0]) throw new Error('Batch not found');
            if (batchRes.rows[0].status !== 'DRAFT') throw new Error('Can only generate items for DRAFT batches');

            const newItems = [];
            
            for (const stmtId of statementIds) {
                if (type === 'PRODUCER') {
                    // Lock statement row
                    const stmtRes = await client.query('SELECT * FROM producer_statements WHERE id = $1 FOR SHARE', [stmtId]);
                    const stmt = stmtRes.rows[0];
                    if (!stmt) continue;
                    if (stmt.status !== 'FINALIZED' && stmt.status !== 'LOCKED') throw new Error(`Statement ${stmtId} is not locked/finalized.`);
                    
                    const expectedAmount = stmt.net_payable;
                    
                    // Calc snapshot must capture truth
                    const snapshot = {
                        statement_id: stmt.id,
                        statement_type: 'PRODUCER',
                        payee_user_id: stmt.user_id,
                        organization_id: stmt.organization_id,
                        pay_period_id: stmt.pay_period_id,
                        expected_amount: expectedAmount,
                        totals: {
                            gross_commission: stmt.gross_confirmed_commission,
                            adjustments: stmt.adjustments_total,
                            chargebacks: stmt.chargebacks_total,
                            net_payable: stmt.net_payable
                        }
                    };
                    
                    const res = await client.query(`
                        INSERT INTO payout_batch_items (
                            payout_batch_id, organization_id, statement_type, producer_statement_id,
                            payee_user_id, expected_amount, approved_amount, status, calc_snapshot
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT', $8)
                        RETURNING *
                    `, [
                        batchId, stmt.organization_id, 'PRODUCER', stmt.id,
                        stmt.user_id, expectedAmount, expectedAmount, snapshot
                    ]);
                    newItems.push(res.rows[0]);
                } else if (type === 'AGENCY') {
                    const stmtRes = await client.query('SELECT * FROM agency_statements WHERE id = $1 FOR SHARE', [stmtId]);
                    const stmt = stmtRes.rows[0];
                    if (!stmt) continue;
                    if (stmt.status !== 'FINALIZED' && stmt.status !== 'LOCKED') throw new Error(`Statement ${stmtId} is not locked/finalized.`);
                    
                    const expectedAmount = stmt.net_settlement_amount;
                    
                    const snapshot = {
                        statement_id: stmt.id,
                        statement_type: 'AGENCY',
                        organization_id: stmt.organization_id,
                        payee_organization_id: stmt.organization_id, // Agency is paid to its org
                        pay_period_id: stmt.pay_period_id,
                        expected_amount: expectedAmount,
                        totals: {
                            gross_commission: stmt.gross_reconciled_commission,
                            producer_payouts: stmt.producer_payout_total,
                            retained_overrides: stmt.retained_override_total,
                            adjustments: stmt.adjustments_total,
                            chargebacks: stmt.chargebacks_total,
                            net_settlement_amount: stmt.net_settlement_amount
                        }
                    };
                    
                    const res = await client.query(`
                        INSERT INTO payout_batch_items (
                            payout_batch_id, organization_id, statement_type, agency_statement_id,
                            payee_organization_id, expected_amount, approved_amount, status, calc_snapshot
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT', $8)
                        RETURNING *
                    `, [
                        batchId, stmt.organization_id, 'AGENCY', stmt.id,
                        stmt.organization_id, expectedAmount, expectedAmount, snapshot
                    ]);
                    newItems.push(res.rows[0]);
                }
            }

            await client.query('COMMIT');
            return newItems;
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    // ==========================================
    // APPROVALS
    // ==========================================

    static async approvePayoutBatch(batchId: string, approvedByUserId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const batchRes = await client.query('SELECT * FROM payout_batches WHERE id = $1 FOR UPDATE', [batchId]);
            if (!batchRes.rows[0]) throw new Error('Batch not found');
            
            // Allow approving DRAFT or PENDING_APPROVAL
            if (!['DRAFT', 'PENDING_APPROVAL'].includes(batchRes.rows[0].status)) {
                throw new Error('Batch is not in an approvable state');
            }

            // Approve all items
            await client.query(`
                UPDATE payout_batch_items 
                SET status = 'APPROVED'
                WHERE payout_batch_id = $1 AND status = 'DRAFT'
            `, [batchId]);

            // Approve the batch itself
            const res = await client.query(`
                UPDATE payout_batches
                SET status = 'APPROVED', approved_by_user_id = $2, approved_at = NOW(), updated_at = NOW()
                WHERE id = $1
                RETURNING *
            `, [batchId, approvedByUserId]);

            await client.query('COMMIT');
            return res.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    static async approvePayoutItem(itemId: string, approvedAmount: number) {
        const itemRes = await pool.query('SELECT expected_amount FROM payout_batch_items WHERE id = $1', [itemId]);
        if (!itemRes.rows[0]) throw new Error('Item not found');
        if (approvedAmount > parseFloat(itemRes.rows[0].expected_amount)) {
            throw new Error('Approved amount cannot exceed expected amount without explicit variance workflow');
        }

        const res = await pool.query(`
            UPDATE payout_batch_items
            SET approved_amount = $2, 
                status = CASE WHEN status = 'DRAFT' THEN 'APPROVED' ELSE status END,
                updated_at = NOW()
            WHERE id = $1
            RETURNING *
        `, [itemId, approvedAmount]);
        
        await this.recomputePayoutBatchState(res.rows[0].payout_batch_id);
        return res.rows[0];
    }

    // ==========================================
    // DISBURSEMENTS
    // ==========================================

    static async recordDisbursement(data: {
        organization_id?: string | null;
        payout_batch_id?: string | null;
        payment_method: 'ACH' | 'WIRE' | 'CHECK' | 'INTERNAL_TRANSFER' | 'MANUAL' | 'OTHER';
        reference_number?: string | null;
        external_reference?: string | null;
        paid_to_name: string;
        paid_to_user_id?: string | null;
        paid_to_organization_id?: string | null;
        gross_amount: number;
        paid_at: Date | string;
        notes?: string | null;
        recorded_by_user_id: string;
    }) {
        const res = await pool.query(`
            INSERT INTO disbursements (
                organization_id, payout_batch_id, payment_method, reference_number,
                external_reference, paid_to_name, paid_to_user_id, paid_to_organization_id,
                gross_amount, paid_at, status, notes, recorded_by_user_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'RECORDED', $11, $12)
            RETURNING *
        `, [
            data.organization_id || null, data.payout_batch_id || null, data.payment_method, data.reference_number || null,
            data.external_reference || null, data.paid_to_name, data.paid_to_user_id || null, data.paid_to_organization_id || null,
            data.gross_amount, data.paid_at, data.notes || null, data.recorded_by_user_id
        ]);
        return res.rows[0];
    }

    static async listDisbursements(filters: { payout_batch_id?: string; limit?: number; offset?: number }) {
        let query = `
            SELECT d.*, 
                   COALESCE(pu.first_name || ' ' || pu.last_name, org.name) as paid_to_display_name,
                   (SELECT COALESCE(SUM(allocated_amount), 0) FROM disbursement_allocations WHERE disbursement_id = d.id) as total_allocated
            FROM disbursements d
            LEFT JOIN users pu ON d.paid_to_user_id = pu.id
            LEFT JOIN organizations org ON d.paid_to_organization_id = org.id
            WHERE 1=1
        `;
        const params: any[] = [];
        if (filters.payout_batch_id) {
            params.push(filters.payout_batch_id);
            query += ` AND d.payout_batch_id = $${params.length}`;
        }
        query += ` ORDER BY d.paid_at DESC`;
        
        if (filters.limit) {
            params.push(filters.limit);
            query += ` LIMIT $${params.length}`;
        }
        if (filters.offset) {
            params.push(filters.offset);
            query += ` OFFSET $${params.length}`;
        }

        const res = await pool.query(query, params);
        return { disbursements: res.rows };
    }

    static async getDisbursementDetail(id: string) {
        const res = await pool.query(`SELECT * FROM disbursements WHERE id = $1`, [id]);
        if (!res.rows[0]) return null;
        const disb = res.rows[0];
        
        const allocRes = await pool.query(`
            SELECT a.*, pbi.statement_type, pbi.expected_amount, pbi.approved_amount, pbi.paid_amount
            FROM disbursement_allocations a
            JOIN payout_batch_items pbi ON a.payout_batch_item_id = pbi.id
            WHERE a.disbursement_id = $1
        `, [id]);
        disb.allocations = allocRes.rows;
        
        return disb;
    }

    // ==========================================
    // ALLOCATIONS & RECOMPUTES
    // ==========================================

    static async allocateDisbursement(disbursementId: string, payoutBatchItemId: string, amount: number, userId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Lock records
            const disbRes = await client.query('SELECT * FROM disbursements WHERE id = $1 FOR UPDATE', [disbursementId]);
            if (!disbRes.rows[0]) throw new Error('Disbursement not found');
            
            const itemRes = await client.query('SELECT * FROM payout_batch_items WHERE id = $1 FOR UPDATE', [payoutBatchItemId]);
            if (!itemRes.rows[0]) throw new Error('Payout item not found');
            
            // Create allocation
            await client.query(`
                INSERT INTO disbursement_allocations (disbursement_id, payout_batch_item_id, allocated_amount, created_by_user_id)
                VALUES ($1, $2, $3, $4)
            `, [disbursementId, payoutBatchItemId, amount, userId]);
            
            await client.query('COMMIT');
            
            // Recompute statuses outside the explicit transaction lock for clarity, but within same logical boundary
            await this.recomputePayoutItemState(payoutBatchItemId);
            await this.recomputeDisbursementState(disbursementId);
            
            return true;
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    static async recomputePayoutItemState(itemId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const itemRes = await client.query('SELECT * FROM payout_batch_items WHERE id = $1 FOR UPDATE', [itemId]);
            const item = itemRes.rows[0];
            if (!item) throw new Error('Item not found');
            
            const allocRes = await client.query('SELECT COALESCE(SUM(allocated_amount), 0) as total FROM disbursement_allocations WHERE payout_batch_item_id = $1', [itemId]);
            const totalPaid = parseFloat(allocRes.rows[0].total) || 0;
            const approvedAmount = parseFloat(item.approved_amount) || 0;
            const varianceAmount = approvedAmount - totalPaid;
            
            let newStatus = item.status;
            
            if (item.status !== 'CANCELLED' && item.status !== 'RECONCILED' && item.status !== 'DRAFT') {
                if (totalPaid === 0) {
                    newStatus = 'APPROVED';
                } else if (varianceAmount === 0) {
                    newStatus = 'PAID';
                } else if (varianceAmount < 0) {
                    newStatus = 'VARIANCE';
                } else {
                    newStatus = 'PARTIALLY_PAID';
                }
            }
            
            await client.query(`
                UPDATE payout_batch_items
                SET paid_amount = $2, variance_amount = $3, status = $4, updated_at = NOW()
                WHERE id = $1
            `, [itemId, totalPaid, varianceAmount, newStatus]);
            
            await client.query('COMMIT');
            
            await this.recomputePayoutBatchState(item.payout_batch_id);
            
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    static async recomputePayoutBatchState(batchId: string) {
        // Roll up item states to batch state
        const res = await pool.query(`
            SELECT status FROM payout_batch_items WHERE payout_batch_id = $1
        `, [batchId]);
        
        const statuses = res.rows.map(r => r.status);
        if (statuses.length === 0) return;
        
        let batchStatus = 'APPROVED'; // default base if not fully paid
        
        const allPaid = statuses.every(s => s === 'PAID' || s === 'RECONCILED' || s === 'CANCELLED');
        const anyPartial = statuses.some(s => s === 'PARTIALLY_PAID');
        const anyReconciling = statuses.some(s => s === 'VARIANCE');
        
        if (allPaid) {
            batchStatus = 'PAID';
        } else if (anyPartial || statuses.some(s => s === 'PAID')) {
            batchStatus = 'PARTIALLY_PAID';
        }
        
        if (anyReconciling) {
            batchStatus = 'RECONCILING'; // Has unresolved variance items
        }
        
        // If the batch was explicitly marked CLOSED, don't rollback state unless necessary
        const batchRes = await pool.query('SELECT status FROM payout_batches WHERE id = $1', [batchId]);
        if (batchRes.rows[0]?.status === 'CLOSED') {
            batchStatus = 'CLOSED';
        }

        // If batch is DRAFT, don't push it forward automatically
        if (batchRes.rows[0]?.status === 'DRAFT') {
            batchStatus = 'DRAFT';
        }

        await pool.query(`
            UPDATE payout_batches
            SET status = $2, updated_at = NOW()
            WHERE id = $1 AND status NOT IN ('DRAFT', 'CLOSED')
        `, [batchId, batchStatus]);
    }

    static async recomputeDisbursementState(disbursementId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const dRes = await client.query('SELECT * FROM disbursements WHERE id = $1 FOR UPDATE', [disbursementId]);
            const d = dRes.rows[0];
            if (!d) return;
            
            const allocRes = await client.query('SELECT COALESCE(SUM(allocated_amount), 0) as total FROM disbursement_allocations WHERE disbursement_id = $1', [disbursementId]);
            const totalAllocated = parseFloat(allocRes.rows[0].total) || 0;
            const grossAmount = parseFloat(d.gross_amount) || 0;
            
            let status = 'RECORDED';
            if (d.status !== 'VOIDED' && d.status !== 'RECONCILED') {
                if (totalAllocated >= grossAmount) {
                    status = 'FULLY_ALLOCATED';
                } else if (totalAllocated > 0) {
                    status = 'PARTIALLY_ALLOCATED';
                }
            }
            
            await client.query(`UPDATE disbursements SET status = $2, updated_at = NOW() WHERE id = $1`, [disbursementId, status]);
            
            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    // ==========================================
    // RECONCILIATION
    // ==========================================

    static async createReconciliationEntry(data: {
        organization_id?: string | null;
        payout_batch_item_id?: string | null;
        disbursement_id?: string | null;
        reconciliation_type: 'MATCHED' | 'SHORT_PAY' | 'OVERPAY' | 'UNMATCHED_DISBURSEMENT' | 'VOID' | 'WRITE_OFF' | 'CARRY_FORWARD' | 'OTHER';
        expected_amount?: number;
        actual_amount?: number;
        variance_amount?: number;
        note: string;
        created_by_user_id: string;
    }) {
        const res = await pool.query(`
            INSERT INTO cash_reconciliation_entries (
                organization_id, payout_batch_item_id, disbursement_id, reconciliation_type,
                expected_amount, actual_amount, variance_amount, status, note, created_by_user_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN', $8, $9)
            RETURNING *
        `, [
            data.organization_id || null, data.payout_batch_item_id || null, data.disbursement_id || null,
            data.reconciliation_type, data.expected_amount || null, data.actual_amount || null,
            data.variance_amount || null, data.note, data.created_by_user_id
        ]);
        
        if (data.payout_batch_item_id) {
            await pool.query(`UPDATE payout_batch_items SET status = 'VARIANCE' WHERE id = $1`, [data.payout_batch_item_id]);
            await this.recomputePayoutBatchState(
                (await pool.query('SELECT payout_batch_id FROM payout_batch_items WHERE id = $1', [data.payout_batch_item_id])).rows[0].payout_batch_id
            );
        }
        
        return res.rows[0];
    }

    static async resolveReconciliationEntry(entryId: string, resolvedByUserId: string, note?: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const res = await client.query(`
                UPDATE cash_reconciliation_entries
                SET status = 'RESOLVED', resolved_by_user_id = $2, resolved_at = NOW(),
                    note = CASE WHEN $3::text IS NOT NULL THEN note || E'\nResolution: ' || $3::text ELSE note END
                WHERE id = $1 AND status = 'OPEN'
                RETURNING *
            `, [entryId, resolvedByUserId, note || null]);
            
            if (res.rows[0]?.payout_batch_item_id) {
                await client.query(`UPDATE payout_batch_items SET status = 'RECONCILED' WHERE id = $1`, [res.rows[0].payout_batch_item_id]);
                await client.query('COMMIT');
                
                const itemRes = await pool.query('SELECT payout_batch_id FROM payout_batch_items WHERE id = $1', [res.rows[0].payout_batch_item_id]);
                await this.recomputePayoutBatchState(itemRes.rows[0].payout_batch_id);
            } else {
                await client.query('COMMIT');
            }
            
            return res.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    // ==========================================
    // COMMISSION PAYOUT STATUS CASCADE
    // ==========================================

    /**
     * After a disbursement is allocated, trace back through the payout chain
     * and mark source policy_commissions as PAID to the agent — but ONLY
     * for commissions linked to fully-paid payout batch items.
     * 
     * Chain: disbursement → allocations → batch_items → statements → statement_lines → commissions
     * 
     * Safety rules:
     * - Only marks commissions when payout_batch_item.status = 'PAID' (fully allocated)
     * - Skips VOIDED disbursements
     * - Skips CANCELLED batch items
     * - Partial allocations leave source commissions unpaid
     * 
     * commission_status = PAID means carrier paid agency.
     * payout_status = PAID means agent was paid by finance via bank.
     */
    static async markCommissionsAsPaidFromDisbursement(disbursementId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Guard: verify disbursement is not voided
            const { rows: [disb] } = await client.query(
                `SELECT id, status, recorded_by_user_id FROM disbursements WHERE id = $1 FOR SHARE`,
                [disbursementId]
            );
            if (!disb) throw new Error('Disbursement not found');
            if (disb.status === 'VOIDED') {
                await client.query('COMMIT');
                return { commissions_updated: 0, skipped_reason: 'DISBURSEMENT_VOIDED' };
            }

            // Only mark commissions for payout batch items that are FULLY PAID
            // (meaning total allocated amount equals approved amount)
            // The recomputePayoutItemState() method sets status = 'PAID' when variance = 0
            const result = await client.query(`
                UPDATE policy_commissions
                SET payout_status = 'PAID',
                    updated_at = NOW()
                WHERE id IN (
                    SELECT psl.policy_commission_id
                    FROM producer_statement_lines psl
                    JOIN producer_statements ps ON psl.producer_statement_id = ps.id
                    JOIN payout_batch_items pbi ON pbi.producer_statement_id = ps.id
                    JOIN disbursement_allocations da ON da.payout_batch_item_id = pbi.id
                    WHERE da.disbursement_id = $1
                      AND psl.policy_commission_id IS NOT NULL
                      -- Only for fully-paid batch items (not partial)
                      AND pbi.status = 'PAID'
                      -- Skip cancelled/voided items
                      AND pbi.status NOT IN ('CANCELLED')
                )
                AND payout_status NOT IN ('PAID', 'REVERSED', 'HELD')
            `, [disbursementId]);

            // Count items that are still partially paid (for audit logging)
            const { rows: [partial] } = await client.query(`
                SELECT COUNT(DISTINCT pbi.id) AS count
                FROM payout_batch_items pbi
                JOIN disbursement_allocations da ON da.payout_batch_item_id = pbi.id
                WHERE da.disbursement_id = $1
                  AND pbi.status IN ('PARTIALLY_PAID', 'APPROVED')
            `, [disbursementId]);

            await client.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
                VALUES (
                    $2,
                    'COMMISSIONS_MARKED_PAID',
                    'DISBURSEMENT',
                    $1,
                    $3,
                    NOW()
                )
            `, [
                disbursementId,
                disb.recorded_by_user_id,
                JSON.stringify({
                    commissions_updated: result.rowCount,
                    partial_items_remaining: parseInt(partial.count),
                })
            ]);

            await client.query('COMMIT');
            return {
                commissions_updated: result.rowCount,
                partial_items_remaining: parseInt(partial.count),
            };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }
}
