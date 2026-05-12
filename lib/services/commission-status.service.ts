import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import { emitSystemEvent } from './event.service';
import { ApiErrorResponse } from '../validators/shared';

export interface CommissionStatusFilters {
    organization_id?: string;
    carrier_id?: string;
    agent_id?: string;
    commission_status?: string;
    reason_code?: string;
    search?: string;
    created_after?: string;
    created_before?: string;
}

export interface UpdateCommissionStatusPayload {
    policy_commission_id: string;
    new_status: 'PENDING' | 'PAID' | 'CHARGEBACK';
    note: string;
    reason_code?: string;
    amount_impact?: number;
    evidence_document_id?: string;
}

const ALLOWED_REASON_CODES = ['LAPSE', 'NSF', 'EARLY_CANCEL', 'CARRIER_REVERSAL', 'PREMIUM_NOT_TAKEN', 'OTHER'];

export class CommissionStatusService {
    private static enforceFinanceOps(user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            throw new ApiErrorResponse('Forbidden: Only ADMIN and OPS can perform commission status operations', 'FORBIDDEN', 403);
        }
    }

    static async listCommissionStatuses(user: AppUser, filters: CommissionStatusFilters) {
        this.enforceFinanceOps(user);

        let query = `
            SELECT pc.id, pc.commission_status, pc.commission_status_updated_at, pc.commission_status_updated_by,
                   pc.organization_id, p.carrier_id, pc.agent_id, pc.policy_id,
                   o.name as organization_name, c.name as carrier_name, 
                   u.email as agent_email, u.first_name as agent_first_name, u.last_name as agent_last_name,
                   p.policy_number,
                   op.email as updated_by_email
            FROM policy_commissions pc
            LEFT JOIN organizations o ON pc.organization_id = o.id
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON pc.agent_id = u.id
            LEFT JOIN users op ON pc.commission_status_updated_by = op.id
            WHERE 1=1
        `;
        const params: any[] = [];
        let pidx = 1;

        if (filters.organization_id) { query += ` AND pc.organization_id = $${pidx++}`; params.push(filters.organization_id); }
        if (filters.carrier_id) { query += ` AND p.carrier_id = $${pidx++}`; params.push(filters.carrier_id); }
        if (filters.agent_id) { query += ` AND pc.agent_id = $${pidx++}`; params.push(filters.agent_id); }
        if (filters.commission_status) { query += ` AND pc.commission_status = $${pidx++}`; params.push(filters.commission_status); }
        if (filters.search) {
            query += ` AND (p.policy_number ILIKE $${pidx} OR pc.id::text ILIKE $${pidx})`;
            params.push(`%${filters.search}%`);
            pidx++;
        }
        if (filters.created_after) { query += ` AND pc.commission_status_updated_at >= $${pidx++}`; params.push(filters.created_after); }
        if (filters.created_before) { query += ` AND pc.commission_status_updated_at <= $${pidx++}`; params.push(filters.created_before); }
        
        if (filters.reason_code) {
            query += ` AND (
                SELECT reason_code FROM commission_status_history h 
                WHERE h.policy_commission_id = pc.id 
                ORDER BY h.created_at DESC LIMIT 1
            ) = $${pidx++}`;
            params.push(filters.reason_code);
        }
        
        query += ` ORDER BY pc.commission_status_updated_at DESC NULLS LAST LIMIT 500`;
        
        const res = await pool.query(query, params);
        return res.rows;
    }

    static async updateCommissionStatus(user: AppUser, payload: UpdateCommissionStatusPayload) {
        this.enforceFinanceOps(user);

        if (!payload.note || payload.note.trim() === '') {
            throw new ApiErrorResponse('A note is required for all status changes', 'NOTE_REQUIRED', 400);
        }

        if (payload.new_status === 'CHARGEBACK') {
            if (!payload.reason_code) {
                throw new ApiErrorResponse('Reason code is required for chargebacks', 'REASON_REQUIRED', 400);
            }
            if (!ALLOWED_REASON_CODES.includes(payload.reason_code)) {
                throw new ApiErrorResponse('Invalid chargeback reason code', 'INVALID_REASON', 400);
            }
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const currentRes = await client.query(`
                SELECT pc.commission_status, pc.organization_id, pc.policy_id, p.application_id, p.carrier_id 
                FROM policy_commissions pc
                LEFT JOIN policies p ON pc.policy_id = p.id
                WHERE pc.id = $1 FOR UPDATE OF pc
            `, [payload.policy_commission_id]);

            if (currentRes.rows.length === 0) {
                throw new ApiErrorResponse('Commission record not found', 'NOT_FOUND', 404);
            }

            const current = currentRes.rows[0];
            const previousStatus = current.commission_status;

            if (previousStatus === payload.new_status) {
                throw new ApiErrorResponse('Status is already set to ' + payload.new_status, 'NOOP', 400);
            }

            // Write append-only history
            await client.query(`
                INSERT INTO commission_status_history (
                    organization_id, policy_commission_id, policy_id, application_id, carrier_id,
                    previous_status, new_status, reason_code, note, amount_impact, evidence_document_id, changed_by_user_id
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            `, [
                current.organization_id, payload.policy_commission_id, current.policy_id, current.application_id, current.carrier_id,
                previousStatus, payload.new_status, payload.reason_code || null, payload.note, 
                payload.amount_impact || null, payload.evidence_document_id || null, user.id
            ]);

            // Update main record
            await client.query(`
                UPDATE policy_commissions 
                SET commission_status = $1, 
                    commission_status_updated_at = NOW(), 
                    commission_status_updated_by = $2
                WHERE id = $3
            `, [payload.new_status, user.id, payload.policy_commission_id]);

            // Emit system event
            await emitSystemEvent({
                event_type: 'COMMISSION_STATUS_CHANGED',
                entity_type: 'POLICY_COMMISSION',
                entity_id: payload.policy_commission_id,
                user_id: user.id,
                payload: {
                    previous_status: previousStatus,
                    new_status: payload.new_status,
                    reason_code: payload.reason_code,
                    amount_impact: payload.amount_impact,
                    note: payload.note
                }
            }, client);

            await client.query('COMMIT');
            return { ok: true, previous_status: previousStatus, new_status: payload.new_status };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    static async getCommissionStatusHistory(user: AppUser, policyCommissionId: string) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            let checkQuery = `SELECT 1 FROM policy_commissions WHERE id = $1`;
            const checkParams: any[] = [policyCommissionId];
            
            const userRoleStr = (user.role || '').toUpperCase();
            const membershipRoleStr = ((user as any).membership_role || '').toUpperCase();
            
            if (['ORG_OWNER', 'ORG_ADMIN'].includes(userRoleStr) || ['ORG_OWNER', 'ORG_ADMIN'].includes(membershipRoleStr)) {
                checkQuery += ` AND organization_id = (SELECT organization_id FROM users WHERE id = $2)`;
                checkParams.push(user.id);
            } else if (['ORG_MANAGER', 'MANAGER'].includes(userRoleStr) || ['ORG_MANAGER', 'MANAGER'].includes(membershipRoleStr)) {
                checkQuery += ` AND agent_id IN (SELECT user_id FROM organization_memberships WHERE reports_to_user_id = $2)`;
                checkParams.push(user.id);
            } else {
                // Default to agent scoping
                checkQuery += ` AND agent_id = $2`;
                checkParams.push(user.id);
            }
            
            const check = await pool.query(checkQuery, checkParams);
            if (check.rows.length === 0) throw new ApiErrorResponse('Not found', 'NOT_FOUND', 404);
        }

        const res = await pool.query(`
            SELECT h.*, u.email as changed_by_email 
            FROM commission_status_history h
            JOIN users u ON h.changed_by_user_id = u.id
            WHERE h.policy_commission_id = $1
            ORDER BY h.created_at DESC
        `, [policyCommissionId]);

        // If non-admin, scrub the note
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return res.rows.map(r => ({
                ...r,
                note: '[Redacted for operational security]'
            }));
        }

        return res.rows;
    }

    static async listCommissionStatusHistory(user: AppUser, filters: CommissionStatusFilters) {
        this.enforceFinanceOps(user);

        let query = `
            SELECT h.*, u.email as changed_by_email, p.policy_number
            FROM commission_status_history h
            LEFT JOIN users u ON h.changed_by_user_id = u.id
            LEFT JOIN policies p ON h.policy_id = p.id
            WHERE 1=1
        `;
        const params: any[] = [];
        let pidx = 1;

        if (filters.organization_id) { query += ` AND h.organization_id = $${pidx++}`; params.push(filters.organization_id); }
        if (filters.carrier_id) { query += ` AND h.carrier_id = $${pidx++}`; params.push(filters.carrier_id); }
        if (filters.commission_status) { query += ` AND h.new_status = $${pidx++}`; params.push(filters.commission_status); }
        if (filters.reason_code) { query += ` AND h.reason_code = $${pidx++}`; params.push(filters.reason_code); }
        
        if (filters.created_after) { query += ` AND h.created_at >= $${pidx++}`; params.push(filters.created_after); }
        if (filters.created_before) { query += ` AND h.created_at <= $${pidx++}`; params.push(filters.created_before); }

        query += ` ORDER BY h.created_at DESC LIMIT 500`;
        const res = await pool.query(query, params);
        return res.rows;
    }
}
