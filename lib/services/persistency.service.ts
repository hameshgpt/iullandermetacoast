import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import { emitSystemEvent } from './event.service';
import { ApiErrorResponse } from '../validators/shared';

export type PolicyRetentionStatus = 'IN_FORCE' | 'PENDING_ISSUE' | 'LAPSED' | 'CANCELLED' | 'REINSTATED' | 'DECLINED' | 'NOT_TAKEN' | 'UNKNOWN';
export type PolicyStatusReasonCode = 'NSF' | 'EARLY_CANCEL' | 'CLIENT_REQUEST' | 'PREMIUM_NOT_TAKEN' | 'CARRIER_ACTION' | 'OTHER';

export interface RecordStatusTransitionPayload {
    policy_id: string;
    new_status: PolicyRetentionStatus;
    reason_code?: PolicyStatusReasonCode;
    note?: string;
    effective_at: string; // ISO Date
    source_type: 'MANUAL' | 'CARRIER_UPDATE' | 'COMMISSION_STATUS' | 'SYSTEM_RECOMPUTE';
    source_reference_type?: string;
    source_reference_id?: string;
}

export interface PersistencyFilters {
    organization_id?: string;
    agent_id?: string;
    carrier_id?: string;
    issue_date_from?: string;
    issue_date_to?: string;
    retention_status?: PolicyRetentionStatus;
    reason_code?: PolicyStatusReasonCode;
    cohort_window?: '30_DAY' | '60_DAY' | '90_DAY' | '6_MONTH' | '13_MONTH' | '25_MONTH';
    early_lapse_only?: string; // 'true' or 'false'
    reinstated_only?: string; // 'true' or 'false'
}

export class PersistencyService {
    
    // ==========================================
    // RBAC Scope Construction
    // ==========================================
    private static buildScope(user: AppUser, alias: string = 'p'): { clause: string, param: string | null } {
        const userRoleStr = (user.role || '').toUpperCase();
        const membershipRoleStr = ((user as any).membership_role || '').toUpperCase();

        if (['ADMIN', 'OPS'].includes(userRoleStr)) {
            return { clause: '1=1', param: null };
        } else if (['ORG_OWNER', 'ORG_ADMIN'].includes(userRoleStr) || ['ORG_OWNER', 'ORG_ADMIN'].includes(membershipRoleStr)) {
            return { clause: `${alias}.organization_id = (SELECT organization_id FROM users WHERE id = $SCOPED_PARAM)`, param: user.id };
        } else if (['ORG_MANAGER', 'MANAGER'].includes(userRoleStr) || ['ORG_MANAGER', 'MANAGER'].includes(membershipRoleStr)) {
            return { clause: `${alias}.agent_id IN (SELECT user_id FROM organization_memberships WHERE reports_to_user_id = $SCOPED_PARAM)`, param: user.id };
        } else {
            // ORG_AGENT / AGENT
            return { clause: `${alias}.agent_id = $SCOPED_PARAM`, param: user.id };
        }
    }

    private static enforceWriteAuth(user: AppUser) {
        if (!['ADMIN', 'OPS'].includes((user.role || '').toUpperCase())) {
            throw new ApiErrorResponse('Forbidden: Persistency records can only be mutated by ADMIN/OPS.', 'FORBIDDEN', 403);
        }
    }

    // ==========================================
    // Lifecycle Transitions
    // ==========================================
    static async recordPolicyStatusTransition(user: AppUser, payload: RecordStatusTransitionPayload) {
        this.enforceWriteAuth(user);

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const pRes = await client.query(`
                SELECT id, organization_id, application_id, carrier_id, agent_id, retention_status 
                FROM policies WHERE id = $1 FOR UPDATE
            `, [payload.policy_id]);

            if (pRes.rows.length === 0) throw new ApiErrorResponse('Policy not found', 'NOT_FOUND', 404);
            const p = pRes.rows[0];

            await client.query(`
                INSERT INTO policy_status_history (
                    organization_id, policy_id, application_id, carrier_id, agent_id,
                    previous_status, new_status, status_reason_code, status_note,
                    effective_at, recorded_by_user_id, source_type, source_reference_type, source_reference_id
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
            `, [
                p.organization_id, p.id, p.application_id, p.carrier_id, p.agent_id,
                p.retention_status || 'UNKNOWN', payload.new_status, payload.reason_code || null, payload.note || null,
                payload.effective_at, user.id, payload.source_type, payload.source_reference_type || null, payload.source_reference_id || null
            ]);

            // Immediately recompute the policy row
            await this.recomputePolicyRetentionStateInternal(client, p.id);

            await emitSystemEvent({
                event_type: 'POLICY_RETENTION_STATUS_CHANGED',
                entity_type: 'POLICY',
                entity_id: p.id,
                user_id: user.id,
                payload: {
                    previous_status: p.retention_status || 'UNKNOWN',
                    new_status: payload.new_status,
                    reason_code: payload.reason_code,
                    effective_at: payload.effective_at,
                    source_type: payload.source_type
                }
            }, client);

            await client.query('COMMIT');
            return { ok: true, policy_id: p.id };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    static async recomputePolicyRetentionState(user: AppUser, policyId: string) {
        this.enforceWriteAuth(user);
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            await this.recomputePolicyRetentionStateInternal(client, policyId);
            await client.query('COMMIT');
            return { ok: true };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    private static async recomputePolicyRetentionStateInternal(client: any, policyId: string) {
        const histRes = await client.query(`
            SELECT new_status, status_reason_code, effective_at 
            FROM policy_status_history 
            WHERE policy_id = $1 
            ORDER BY effective_at ASC, recorded_at ASC
        `, [policyId]);

        let currentStatus: string | null = null;
        let currentReason: string | null = null;
        let lapseDate: string | null = null;
        let cancelDate: string | null = null;
        let reinstatementDate: string | null = null;
        
        // Compute from chronological ledger
        for (const row of histRes.rows) {
            currentStatus = row.new_status;
            currentReason = row.status_reason_code;
            
            if (currentStatus === 'LAPSED') lapseDate = lapseDate || row.effective_at;
            if (currentStatus === 'CANCELLED') cancelDate = cancelDate || row.effective_at;
            if (currentStatus === 'REINSTATED') reinstatementDate = row.effective_at;
        }

        await client.query(`
            UPDATE policies SET 
                retention_status = $1,
                status_reason_code = $2,
                lapse_date = $3,
                cancel_date = $4,
                reinstatement_date = $5,
                retention_status_updated_at = NOW()
            WHERE id = $6
        `, [currentStatus, currentReason, lapseDate, cancelDate, reinstatementDate, policyId]);
    }

    // ==========================================
    // Reads / Cohort Construction
    // ==========================================

    static async getPolicyPersistencyDetail(user: AppUser, policyId: string) {
        const scope = this.buildScope(user, 'p');
        const pRes = await pool.query(`
            SELECT p.*, c.name as carrier_name, u.first_name, u.last_name, u.email as agent_email
            FROM policies p
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON p.agent_id = u.id
            WHERE p.id = $1 AND ${scope.clause.replace('$SCOPED_PARAM', '$2')}
        `, scope.param ? [policyId, scope.param] : [policyId]);

        if (pRes.rows.length === 0) throw new ApiErrorResponse('Policy not found or out of scope', 'NOT_FOUND', 404);

        const hRes = await pool.query(`
            SELECT h.*, u.email as recorded_by_email 
            FROM policy_status_history h
            LEFT JOIN users u ON h.recorded_by_user_id = u.id
            WHERE h.policy_id = $1
            ORDER BY h.effective_at DESC, h.recorded_at DESC
        `, [policyId]);

        // Redact notes for non-admins
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            hRes.rows.forEach(r => {
                if (r.status_note) r.status_note = '[Redacted for operational security]';
            });
        }

        return { policy: pRes.rows[0], history: hRes.rows };
    }

    static async getPersistencySummary(user: AppUser, filters: PersistencyFilters) {
        const scope = this.buildScope(user, 'p');
        let query = `
            SELECT 
                COUNT(*) as total_policies,
                COUNT(*) FILTER (WHERE p.retention_status = 'IN_FORCE') as active_in_force,
                COUNT(*) FILTER (WHERE p.retention_status IN ('LAPSED', 'CANCELLED', 'NOT_TAKEN')) as total_lost,
                COUNT(*) FILTER (WHERE p.reinstatement_date IS NOT NULL) as total_reinstated,
                COUNT(*) FILTER (WHERE p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '90 days')) as early_lapse
            FROM policies p
            WHERE p.issue_date IS NOT NULL AND ${scope.clause.replace('$SCOPED_PARAM', '$1')}
        `;
        
        const { finalQuery, params } = this.applyFilters(query, filters, scope.param ? [scope.param] : []);
        const res = await pool.query(finalQuery, params);
        return res.rows[0];
    }

    static async getPersistencyCohorts(user: AppUser, filters: PersistencyFilters) {
        const scope = this.buildScope(user, 'p');
        
        // Compute cohorts based on issue_date month-year grouping
        let query = `
            WITH CohortBase AS (
                SELECT 
                    date_trunc('month', p.issue_date) as cohort_month,
                    COUNT(*) as issued_count,
                    
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '30 days') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                    ) as eligible_30d,
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '30 days') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                        AND NOT (
                            (p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '30 days')) OR 
                            (p.cancel_date IS NOT NULL AND p.cancel_date < (p.issue_date + INTERVAL '30 days'))
                        )
                    ) as retained_30d,

                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '60 days') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                    ) as eligible_60d,
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '60 days') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                        AND NOT (
                            (p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '60 days')) OR 
                            (p.cancel_date IS NOT NULL AND p.cancel_date < (p.issue_date + INTERVAL '60 days'))
                        )
                    ) as retained_60d,

                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '90 days') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                    ) as eligible_90d,
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '90 days') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                        AND NOT (
                            (p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '90 days')) OR 
                            (p.cancel_date IS NOT NULL AND p.cancel_date < (p.issue_date + INTERVAL '90 days'))
                        )
                    ) as retained_90d,

                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '6 months') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                    ) as eligible_6m,
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '6 months') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                        AND NOT (
                            (p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '6 months')) OR 
                            (p.cancel_date IS NOT NULL AND p.cancel_date < (p.issue_date + INTERVAL '6 months'))
                        )
                    ) as retained_6m,

                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '13 months') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                    ) as eligible_13m,
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '13 months') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                        AND NOT (
                            (p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '13 months')) OR 
                            (p.cancel_date IS NOT NULL AND p.cancel_date < (p.issue_date + INTERVAL '13 months'))
                        )
                    ) as retained_13m,

                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '25 months') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                    ) as eligible_25m,
                    COUNT(*) FILTER (WHERE 
                        (p.issue_date + INTERVAL '25 months') <= (NOW() AT TIME ZONE 'America/New_York')::date 
                        AND NOT (
                            (p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '25 months')) OR 
                            (p.cancel_date IS NOT NULL AND p.cancel_date < (p.issue_date + INTERVAL '25 months'))
                        )
                    ) as retained_25m

                FROM policies p
                WHERE p.issue_date IS NOT NULL AND ${scope.clause.replace('$SCOPED_PARAM', '$1')}
        `;
        
        let pIdx = scope.param ? 2 : 1;
        const params: any[] = scope.param ? [scope.param] : [];
        
        if (filters.organization_id) { query += ` AND p.organization_id = $${pIdx++}`; params.push(filters.organization_id); }
        if (filters.agent_id) { query += ` AND p.agent_id = $${pIdx++}`; params.push(filters.agent_id); }
        if (filters.carrier_id) { query += ` AND p.carrier_id = $${pIdx++}`; params.push(filters.carrier_id); }
        if (filters.issue_date_from) { query += ` AND p.issue_date >= $${pIdx++}`; params.push(filters.issue_date_from); }
        if (filters.issue_date_to) { query += ` AND p.issue_date <= $${pIdx++}`; params.push(filters.issue_date_to); }

        query += `
                GROUP BY date_trunc('month', p.issue_date)
            )
            SELECT 
                cohort_month,
                issued_count,
                eligible_30d, retained_30d, 
                CASE WHEN eligible_30d > 0 THEN ROUND((retained_30d::numeric / eligible_30d) * 100, 2) ELSE NULL END as perc_30d,
                eligible_60d, retained_60d,
                CASE WHEN eligible_60d > 0 THEN ROUND((retained_60d::numeric / eligible_60d) * 100, 2) ELSE NULL END as perc_60d,
                eligible_90d, retained_90d,
                CASE WHEN eligible_90d > 0 THEN ROUND((retained_90d::numeric / eligible_90d) * 100, 2) ELSE NULL END as perc_90d,
                eligible_6m, retained_6m,
                CASE WHEN eligible_6m > 0 THEN ROUND((retained_6m::numeric / eligible_6m) * 100, 2) ELSE NULL END as perc_6m,
                eligible_13m, retained_13m,
                CASE WHEN eligible_13m > 0 THEN ROUND((retained_13m::numeric / eligible_13m) * 100, 2) ELSE NULL END as perc_13m,
                eligible_25m, retained_25m,
                CASE WHEN eligible_25m > 0 THEN ROUND((retained_25m::numeric / eligible_25m) * 100, 2) ELSE NULL END as perc_25m
            FROM CohortBase
            ORDER BY cohort_month DESC
        `;

        const res = await pool.query(query, params);
        return res.rows;
    }

    private static applyFilters(baseQuery: string, filters: PersistencyFilters, initialParams: any[]) {
        const params = [...initialParams];
        let pIdx = params.length + 1;
        let finalQuery = baseQuery;

        if (filters.organization_id) { finalQuery += ` AND p.organization_id = $${pIdx++}`; params.push(filters.organization_id); }
        if (filters.agent_id) { finalQuery += ` AND p.agent_id = $${pIdx++}`; params.push(filters.agent_id); }
        if (filters.carrier_id) { finalQuery += ` AND p.carrier_id = $${pIdx++}`; params.push(filters.carrier_id); }
        if (filters.retention_status) { finalQuery += ` AND p.retention_status = $${pIdx++}`; params.push(filters.retention_status); }
        if (filters.reason_code) { finalQuery += ` AND p.status_reason_code = $${pIdx++}`; params.push(filters.reason_code); }
        if (filters.issue_date_from) { finalQuery += ` AND p.issue_date >= $${pIdx++}`; params.push(filters.issue_date_from); }
        if (filters.issue_date_to) { finalQuery += ` AND p.issue_date <= $${pIdx++}`; params.push(filters.issue_date_to); }
        if (filters.reinstated_only === 'true') { finalQuery += ` AND p.reinstatement_date IS NOT NULL`; }
        if (filters.early_lapse_only === 'true') { finalQuery += ` AND p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '90 days')`; }

        return { finalQuery, params };
    }

    private static async getPersistencyByDimension(user: AppUser, filters: PersistencyFilters, dimensionCol: string, joinAlias: string, joinTable: string, joinNameCol: string) {
        const scope = this.buildScope(user, 'p');
        let query = `
            SELECT 
                p.${dimensionCol} as dimension_id,
                j.${joinNameCol} as dimension_name,
                COUNT(*) as issued_count,
                COUNT(*) FILTER (WHERE p.retention_status = 'IN_FORCE') as active_count,
                COUNT(*) FILTER (WHERE p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '90 days')) as early_lapse_count,
                COUNT(*) FILTER (WHERE p.reinstatement_date IS NOT NULL) as reinstatement_count
            FROM policies p
            LEFT JOIN ${joinTable} j ON p.${dimensionCol} = j.id
            WHERE p.issue_date IS NOT NULL AND ${scope.clause.replace('$SCOPED_PARAM', '$1')}
        `;
        
        const { finalQuery, params } = this.applyFilters(query, filters, scope.param ? [scope.param] : []);
        
        const q = `${finalQuery} GROUP BY p.${dimensionCol}, j.${joinNameCol} ORDER BY issued_count DESC LIMIT 100`;
        const res = await pool.query(q, params);
        return res.rows;
    }

    static async getPersistencyByAgent(user: AppUser, filters: PersistencyFilters) {
        return this.getPersistencyByDimension(user, filters, 'agent_id', 'u', 'users', "first_name || ' ' || last_name");
    }

    static async getPersistencyByAgency(user: AppUser, filters: PersistencyFilters) {
        return this.getPersistencyByDimension(user, filters, 'organization_id', 'o', 'organizations', 'name');
    }

    static async getPersistencyByCarrier(user: AppUser, filters: PersistencyFilters) {
        return this.getPersistencyByDimension(user, filters, 'carrier_id', 'c', 'carriers', 'name');
    }

    static async getEarlyLapseQueue(user: AppUser, filters: PersistencyFilters) {
        const scope = this.buildScope(user, 'p');
        let query = `
            SELECT p.id, p.policy_number, p.issue_date, p.lapse_date, p.status_reason_code, 
                   c.name as carrier_name, u.first_name as agent_first_name, u.last_name as agent_last_name
            FROM policies p
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON p.agent_id = u.id
            WHERE p.lapse_date IS NOT NULL AND p.lapse_date < (p.issue_date + INTERVAL '90 days')
            AND ${scope.clause.replace('$SCOPED_PARAM', '$1')}
        `;
        const { finalQuery, params } = this.applyFilters(query, filters, scope.param ? [scope.param] : []);
        const res = await pool.query(`${finalQuery} ORDER BY p.lapse_date DESC LIMIT 500`, params);
        return res.rows;
    }

    static async getRetentionRiskQueue(user: AppUser, filters: PersistencyFilters) {
        const scope = this.buildScope(user, 'p');
        let query = `
            SELECT p.id, p.policy_number, p.issue_date, p.paid_to_date, p.retention_status, p.status_reason_code,
                   c.name as carrier_name, u.first_name as agent_first_name, u.last_name as agent_last_name
            FROM policies p
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON p.agent_id = u.id
            WHERE ${scope.clause.replace('$SCOPED_PARAM', '$1')} AND (
                p.status_reason_code IN ('NSF', 'PREMIUM_NOT_TAKEN') 
                OR (p.retention_status = 'IN_FORCE' AND p.paid_to_date < (NOW() AT TIME ZONE 'America/New_York')::date - INTERVAL '15 days')
            )
        `;
        const { finalQuery, params } = this.applyFilters(query, filters, scope.param ? [scope.param] : []);
        const res = await pool.query(`${finalQuery} ORDER BY p.paid_to_date ASC NULLS LAST LIMIT 500`, params);
        return res.rows;
    }
}

// Legacy compatibility for dashboards
export async function getPersistencyMetrics(user: AppUser, targetAgentId?: string) {
    return await PersistencyService.getPersistencySummary(user, targetAgentId ? { agent_id: targetAgentId } : {});
}
