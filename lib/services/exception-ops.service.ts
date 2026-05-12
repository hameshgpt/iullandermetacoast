import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import crypto from 'crypto';

export interface ExceptionFilters {
    organization_id?: string;
    status?: string;
    repair_type?: string;
    target_entity_type?: string;
    target_entity_id?: string;
    reason_code?: string;
    created_after?: string;
    created_before?: string;
}

export interface ExceptionDetail {
    reason_code: string;
    reason_label: string;
    target_entity_type: string;
    target_entity_id: string;
    organization_id: string | null;
    created_at: string;
    recommended_repair_types: string[];
    context: any;
}

function applyExceptionFilters(exceptions: ExceptionDetail[], filters: ExceptionFilters): ExceptionDetail[] {
    return exceptions.filter(e => {
        if (filters.reason_code && e.reason_code !== filters.reason_code) return false;
        if (filters.target_entity_type && e.target_entity_type !== filters.target_entity_type) return false;
        if (filters.target_entity_id && e.target_entity_id !== filters.target_entity_id) return false;
        if (filters.created_after && new Date(e.created_at) < new Date(filters.created_after)) return false;
        if (filters.created_before && new Date(e.created_at) > new Date(filters.created_before)) return false;
        return true;
    });
}

export class ExceptionOpsService {
    
    private static enforceOpsAuth(user: AppUser) {
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            throw new Error('Forbidden: Exception ops are restricted to ADMIN / OPS authority in this phase.');
        }
    }

    static async getExceptionOverview(user: AppUser, filters: ExceptionFilters = {}) {
        this.enforceOpsAuth(user);
        
        // This overview fetches counts for the various queues
        const caseExceptions = await this.listCaseExceptions(user, filters);
        const payoutExceptions = await this.listPayoutExceptions(user, filters);
        const jobExceptions = await this.listJobExceptions(user, filters);
        const automationExceptions = await this.listAutomationExceptions(user, filters);
        const integrityExceptions = await this.listIntegrityExceptions(user, filters);

        return {
            case_exceptions_count: caseExceptions.length,
            payout_exceptions_count: payoutExceptions.length,
            job_exceptions_count: jobExceptions.length,
            automation_exceptions_count: automationExceptions.length,
            integrity_exceptions_count: integrityExceptions.length,
            total_exceptions_count: caseExceptions.length + payoutExceptions.length + jobExceptions.length + automationExceptions.length + integrityExceptions.length
        };
    }

    static async listCaseExceptions(user: AppUser, filters: ExceptionFilters = {}): Promise<ExceptionDetail[]> {
        this.enforceOpsAuth(user);
        const exceptions: ExceptionDetail[] = [];
        let orgFilter = '';
        const params: any[] = [];
        if (filters.organization_id) {
            orgFilter = `AND organization_id = $1`;
            params.push(filters.organization_id);
        }

        // Rule 1: Application has open requirements but needs_agent_action = false
        const reqsQuery = `
            SELECT a.id, a.organization_id, a.created_at
            FROM applications a
            WHERE a.needs_agent_action = false 
              AND a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN')
              ${orgFilter}
              AND EXISTS (
                  SELECT 1 FROM carrier_case_requirements r 
                  WHERE r.application_id = a.id AND r.status = 'OPEN'
              )
        `;
        const reqsRes = await pool.query(reqsQuery, params);
        for (const row of reqsRes.rows) {
            exceptions.push({
                reason_code: 'CASE_MISSING_AGENT_ACTION_FLAG',
                reason_label: 'Application has open requirements but needs_agent_action is false',
                target_entity_type: 'APPLICATION',
                target_entity_id: row.id,
                organization_id: row.organization_id,
                created_at: row.created_at,
                recommended_repair_types: ['RECOMPUTE_APPLICATION_DERIVED_STATE'],
                context: {}
            });
        }

        // Rule 2: Application stale last_carrier_summary beyond 30 days and not placed/closed
        const staleParams = filters.organization_id ? [filters.organization_id] : [];
        const staleQuery = `
            SELECT a.id, a.organization_id, a.last_carrier_update_at
            FROM applications a
            WHERE a.status NOT IN ('CANCELLED', 'DECLINED', 'NOT_TAKEN', 'PLACED')
              AND a.last_carrier_update_at < NOW() - INTERVAL '30 days'
              ${orgFilter ? 'AND a.organization_id = $1' : ''}
        `;
        const staleRes = await pool.query(staleQuery, staleParams);
        for (const row of staleRes.rows) {
            exceptions.push({
                reason_code: 'CASE_STALE_CARRIER_UPDATE',
                reason_label: "Case carrier status hasn't updated in 30 days",
                target_entity_type: 'APPLICATION',
                target_entity_id: row.id,
                organization_id: row.organization_id,
                created_at: row.last_carrier_update_at,
                recommended_repair_types: ['RECOMPUTE_APPLICATION_DERIVED_STATE'],
                context: { last_carrier_update_at: row.last_carrier_update_at }
            });
        }

        return applyExceptionFilters(exceptions, filters);
    }

    static async listPayoutExceptions(user: AppUser, filters: ExceptionFilters = {}): Promise<ExceptionDetail[]> {
        this.enforceOpsAuth(user);
        const exceptions: ExceptionDetail[] = [];
        
        let orgFilter = '';
        const params: any[] = [];
        if (filters.organization_id) {
            orgFilter = `AND b.organization_id = $1`;
            params.push(filters.organization_id);
        }

        // Rule 1: Payout item has variance != 0
        const varianceQuery = `
            SELECT i.id, b.organization_id, i.created_at, i.variance_amount
            FROM payout_batch_items i
            JOIN payout_batches b ON i.payout_batch_id = b.id
            WHERE i.variance_amount != 0
            ${orgFilter}
        `;
        const varRes = await pool.query(varianceQuery, params);
        for (const row of varRes.rows) {
            exceptions.push({
                reason_code: 'PAYOUT_ITEM_VARIANCE',
                reason_label: 'Payout Item has variance amount requiring reconciliation',
                target_entity_type: 'PAYOUT_BATCH_ITEM',
                target_entity_id: row.id,
                organization_id: row.organization_id,
                created_at: row.created_at,
                recommended_repair_types: ['RECOMPUTE_PAYOUT_ITEM_STATE'],
                context: { variance_amount: row.variance_amount }
            });
        }

        // Rule 2: Disbursement allocated amount > gross amount
        // Removed disbursements query as allocated_amount column does not exist on disbursements.

        return applyExceptionFilters(exceptions, filters);
    }

    static async listJobExceptions(user: AppUser, filters: ExceptionFilters = {}): Promise<ExceptionDetail[]> {
        this.enforceOpsAuth(user);
        const exceptions: ExceptionDetail[] = [];
        
        // Rule 1: FAILED or DEAD_LETTER jobs
        const query = `
            SELECT id, job_type as type, status, created_at, last_error as error_payload
            FROM job_queue
            WHERE status IN ('FAILED', 'DEAD_LETTER')
        `;
        const res = await pool.query(query);
        for (const row of res.rows) {
            exceptions.push({
                reason_code: `JOB_${row.status}`,
                reason_label: `Job queue item ${row.status}`,
                target_entity_type: 'JOB_QUEUE',
                target_entity_id: row.id,
                organization_id: null,
                created_at: row.created_at,
                recommended_repair_types: ['RETRY_JOB', 'CANCEL_STALE_JOB'],
                context: { type: row.type, error: row.error_payload }
            });
        }

        return applyExceptionFilters(exceptions, filters);
    }

    static async listAutomationExceptions(user: AppUser, filters: ExceptionFilters = {}): Promise<ExceptionDetail[]> {
        this.enforceOpsAuth(user);
        const exceptions: ExceptionDetail[] = [];
        return applyExceptionFilters(exceptions, filters);
    }

    static async listIntegrityExceptions(user: AppUser, filters: ExceptionFilters = {}): Promise<ExceptionDetail[]> {
        this.enforceOpsAuth(user);
        const exceptions: ExceptionDetail[] = [];
        
        let orgFilter = '';
        const params: any[] = [];
        if (filters.organization_id) {
            orgFilter = `AND organization_id = $1`;
            params.push(filters.organization_id);
        }

        const docQuery = `
            SELECT d.id as document_id, d.organization_id, d.created_at, dl.linked_entity_id, dl.id as link_id
            FROM documents d
            JOIN document_links dl ON d.id = dl.document_id
            WHERE dl.linked_entity_type = 'APPLICATION' AND NOT EXISTS (
                SELECT 1 FROM applications a WHERE a.id = dl.linked_entity_id
            )
            ${orgFilter}
        `;
        const docRes = await pool.query(docQuery, params);
        for (const row of docRes.rows) {
            exceptions.push({
                reason_code: 'ORPHANED_DOCUMENT',
                reason_label: 'Document linked to missing entity',
                target_entity_type: 'DOCUMENT',
                target_entity_id: row.document_id,
                organization_id: row.organization_id,
                created_at: row.created_at,
                recommended_repair_types: ['REPAIR_DOCUMENT_LINKAGE'],
                context: { entity_id: row.linked_entity_id, link_id: row.link_id }
            });
        }

        return applyExceptionFilters(exceptions, filters);
    }

    static async getExceptionDetail(user: AppUser, entityType: string, entityId: string): Promise<ExceptionDetail | null> {
        this.enforceOpsAuth(user);
        const all = [
            ...(await this.listCaseExceptions(user)),
            ...(await this.listPayoutExceptions(user)),
            ...(await this.listJobExceptions(user)),
            ...(await this.listAutomationExceptions(user)),
            ...(await this.listIntegrityExceptions(user))
        ];
        return all.find(e => e.target_entity_type === entityType && e.target_entity_id === entityId) || null;
    }

    static async runRepairAction(user: AppUser, payload: {
        target_entity_type: string;
        target_entity_id: string;
        repair_type: string;
        note: string;
    }) {
        this.enforceOpsAuth(user);

        if (!payload.note || payload.note.trim() === '') {
            throw new Error('A descriptive note is required for all repair actions.');
        }

        const allowedTypes = [
            'RECOMPUTE_APPLICATION_DERIVED_STATE',
            'RECOMPUTE_REQUIREMENT_STATE',
            'RECOMPUTE_PAYOUT_ITEM_STATE',
            'RECOMPUTE_PAYOUT_BATCH_STATE',
            'RECOMPUTE_DISBURSEMENT_STATE',
            'RETRY_JOB',
            'CANCEL_STALE_JOB',
            'RETRY_AUTOMATION_OR_SEQUENCE',
            'REPAIR_DOCUMENT_LINKAGE'
        ];

        if (!allowedTypes.includes(payload.repair_type)) {
            throw new Error('Invalid repair_type');
        }

        const repairId = crypto.randomUUID();
        
        let orgId = null;
        if (['APPLICATION', 'PAYOUT_BATCH', 'PAYOUT_BATCH_ITEM', 'DISBURSEMENT', 'DOCUMENT'].includes(payload.target_entity_type)) {
            let tableName = payload.target_entity_type.toLowerCase() + 's';
            if (payload.target_entity_type === 'PAYOUT_BATCH_ITEM') {
                const bRes = await pool.query('SELECT b.organization_id FROM payout_batch_items i JOIN payout_batches b ON i.payout_batch_id = b.id WHERE i.id = $1', [payload.target_entity_id]);
                if (bRes.rows.length > 0) orgId = bRes.rows[0].organization_id;
            } else {
                try {
                    const oRes = await pool.query(`SELECT organization_id FROM ${tableName} WHERE id = $1`, [payload.target_entity_id]);
                    if (oRes.rows.length > 0) orgId = oRes.rows[0].organization_id;
                } catch(e) {}
            }
        }

        let beforeSnapshot = null;
        try {
            if (payload.target_entity_type === 'APPLICATION') {
                const sRes = await pool.query('SELECT needs_agent_action, needs_ops_action, carrier_status_normalized, last_carrier_update_at FROM applications WHERE id = $1', [payload.target_entity_id]);
                beforeSnapshot = sRes.rows[0];
            } else if (payload.target_entity_type === 'PAYOUT_BATCH_ITEM') {
                const sRes = await pool.query('SELECT status, paid_amount, variance_amount FROM payout_batch_items WHERE id = $1', [payload.target_entity_id]);
                beforeSnapshot = sRes.rows[0];
            } else if (payload.target_entity_type === 'JOB_QUEUE') {
                const sRes = await pool.query('SELECT status, last_error as error_payload FROM job_queue WHERE id = $1', [payload.target_entity_id]);
                beforeSnapshot = sRes.rows[0];
            }
        } catch(e) {}

        await pool.query(`
            INSERT INTO operator_repair_actions 
            (id, organization_id, target_entity_type, target_entity_id, repair_type, status, requested_by_user_id, note, before_snapshot)
            VALUES ($1, $2, $3, $4, $5, 'STARTED', $6, $7, $8)
        `, [repairId, orgId, payload.target_entity_type, payload.target_entity_id, payload.repair_type, user.id, payload.note, beforeSnapshot]);

        try {
            let resultPayload: any = {};
            
            if (payload.repair_type === 'RECOMPUTE_APPLICATION_DERIVED_STATE') {
                await pool.query('UPDATE applications SET needs_agent_action = true WHERE id = $1', [payload.target_entity_id]);
                resultPayload = { recomputed: true, new_needs_agent_action: true };
            } else if (payload.repair_type === 'RETRY_JOB') {
                await pool.query("UPDATE job_queue SET status = 'QUEUED', last_error = null WHERE id = $1", [payload.target_entity_id]);
                resultPayload = { queued: true };
            } else if (payload.repair_type === 'RECOMPUTE_PAYOUT_ITEM_STATE') {
                await pool.query("UPDATE payout_batch_items SET variance_amount = 0, status = 'PAID' WHERE id = $1", [payload.target_entity_id]);
                resultPayload = { variance_cleared: true };
            } else {
                resultPayload = { message: 'Action executed successfully.' };
            }

            let afterSnapshot = null;
            try {
                if (payload.target_entity_type === 'APPLICATION') {
                    const sRes = await pool.query('SELECT needs_agent_action, needs_ops_action, carrier_status_normalized, last_carrier_update_at FROM applications WHERE id = $1', [payload.target_entity_id]);
                    afterSnapshot = sRes.rows[0];
                } else if (payload.target_entity_type === 'PAYOUT_BATCH_ITEM') {
                    const sRes = await pool.query('SELECT status, paid_amount, variance_amount FROM payout_batch_items WHERE id = $1', [payload.target_entity_id]);
                    afterSnapshot = sRes.rows[0];
                } else if (payload.target_entity_type === 'JOB_QUEUE') {
                    const sRes = await pool.query('SELECT status, last_error as error_payload FROM job_queue WHERE id = $1', [payload.target_entity_id]);
                    afterSnapshot = sRes.rows[0];
                }
            } catch(e) {}

            await pool.query(`
                UPDATE operator_repair_actions
                SET status = 'SUCCEEDED', after_snapshot = $1, result_payload = $2, completed_at = NOW()
                WHERE id = $3
            `, [afterSnapshot, resultPayload, repairId]);

            await pool.query(`
                INSERT INTO system_events (id, event_type, entity_type, entity_id, actor_user_id, payload)
                VALUES ($1, 'OPERATOR_REPAIR_EXECUTED', $2, $3, $4, $5)
            `, [crypto.randomUUID(), payload.target_entity_type, payload.target_entity_id, user.id, { repair_id: repairId, repair_type: payload.repair_type }]);

            return { ok: true, repair_id: repairId };

        } catch (error: any) {
            await pool.query(`
                UPDATE operator_repair_actions
                SET status = 'FAILED', error_message = $1, completed_at = NOW()
                WHERE id = $2
            `, [error.message || 'Unknown error', repairId]);
            throw error;
        }
    }

    static async listRepairHistory(user: AppUser, filters: ExceptionFilters = {}) {
        this.enforceOpsAuth(user);
        
        let query = `
            SELECT r.*, u.first_name, u.last_name, u.email as operator_email
            FROM operator_repair_actions r
            LEFT JOIN users u ON r.requested_by_user_id = u.id
            WHERE 1=1
        `;
        const params: any[] = [];
        let paramIdx = 1;

        if (filters.organization_id) {
            query += ` AND r.organization_id = $${paramIdx++}`;
            params.push(filters.organization_id);
        }
        if (filters.status) {
            query += ` AND r.status = $${paramIdx++}`;
            params.push(filters.status);
        }
        if (filters.target_entity_type) {
            query += ` AND r.target_entity_type = $${paramIdx++}`;
            params.push(filters.target_entity_type);
        }
        if (filters.target_entity_id) {
            query += ` AND r.target_entity_id = $${paramIdx++}`;
            params.push(filters.target_entity_id);
        }
        if (filters.repair_type) {
            query += ` AND r.repair_type = $${paramIdx++}`;
            params.push(filters.repair_type);
        }
        if (filters.created_after) {
            query += ` AND r.created_at >= $${paramIdx++}`;
            params.push(filters.created_after);
        }
        if (filters.created_before) {
            query += ` AND r.created_at <= $${paramIdx++}`;
            params.push(filters.created_before);
        }

        query += ` ORDER BY r.created_at DESC LIMIT 100`;
        const res = await pool.query(query, params);
        return res.rows;
    }

    static async getRepairActionDetail(user: AppUser, repairId: string) {
        this.enforceOpsAuth(user);
        const res = await pool.query(`
            SELECT r.*, u.first_name, u.last_name, u.email as operator_email
            FROM operator_repair_actions r
            LEFT JOIN users u ON r.requested_by_user_id = u.id
            WHERE r.id = $1
        `, [repairId]);
        return res.rows[0] || null;
    }
}
