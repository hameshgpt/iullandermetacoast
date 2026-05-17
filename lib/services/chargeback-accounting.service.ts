import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';
import { randomUUID } from 'crypto';

export class ChargebackAccountingService {
    private static timezoneOffset = "AT TIME ZONE 'America/New_York'";

    public static async createChargebackCase(user: AppUser, payload: {
        agent_id?: string | null,
        policy_id?: string | null,
        application_id?: string | null,
        policy_commission_id?: string | null,
        reason_code: string,
        notes?: string | null
    }) {
        if (!payload.policy_id && !payload.application_id && !payload.policy_commission_id) {
            throw new Error('Chargeback case must link to source business (policy_id, application_id, or policy_commission_id)');
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Determine Organization
            let orgId = user.organization_id;
            let agentId = payload.agent_id || null;

            if (payload.policy_commission_id) {
                const { rows } = await client.query('SELECT organization_id, agent_id FROM policy_commissions WHERE id = $1', [payload.policy_commission_id]);
                if (rows.length > 0) { orgId = rows[0].organization_id; agentId = agentId || rows[0].agent_id; }
            } else if (payload.policy_id) {
                const { rows } = await client.query('SELECT organization_id, agent_id FROM policies WHERE id = $1', [payload.policy_id]);
                if (rows.length > 0) { orgId = rows[0].organization_id; agentId = agentId || rows[0].agent_id; }
            } else if (payload.application_id) {
                const { rows } = await client.query('SELECT organization_id, agent_id FROM applications WHERE id = $1', [payload.application_id]);
                if (rows.length > 0) { orgId = rows[0].organization_id; agentId = agentId || rows[0].agent_id; }
            }

            const caseId = randomUUID();
            await client.query(`
                INSERT INTO chargeback_cases (
                    id, organization_id, agent_id, policy_id, application_id, policy_commission_id,
                    status, reason_code, opened_at, opened_by_user_id, notes
                ) VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', $7, NOW(), $8, $9)
            `, [
                caseId, orgId, agentId, payload.policy_id || null, payload.application_id || null, payload.policy_commission_id || null,
                payload.reason_code, user.id, payload.notes || null
            ]);

            await client.query('COMMIT');
            return await this.getChargebackCaseDetail(user, caseId);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    public static async addChargebackEntry(user: AppUser, chargebackCaseId: string, payload: {
        entry_type: 'REVERSAL' | 'RECOVERY' | 'ADJUSTMENT' | 'WRITE_OFF',
        amount: number,
        effective_at: Date | string,
        note?: string | null
    }) {
        if (payload.amount < 0) {
            throw new Error('Entry amount must be a positive absolute magnitude');
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const entryId = randomUUID();
            await client.query(`
                INSERT INTO chargeback_entries (id, chargeback_case_id, entry_type, amount, effective_at, created_by_user_id, note)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
            `, [entryId, chargebackCaseId, payload.entry_type, payload.amount, payload.effective_at, user.id, payload.note || null]);

            await this.recomputeChargebackCaseState(chargebackCaseId, client);

            await client.query('COMMIT');
            return await this.getChargebackCaseDetail(user, chargebackCaseId);
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    public static async recomputeChargebackCaseState(chargebackCaseId: string, dbClient?: any) {
        const client = dbClient || await pool.connect();
        try {
            const { rows } = await client.query(`
                SELECT entry_type, amount FROM chargeback_entries WHERE chargeback_case_id = $1
            `, [chargebackCaseId]);

            let total_reversal_amount = 0;
            let total_recovered_amount = 0;
            let written_off_amount = 0;

            for (const row of rows) {
                const amt = Number(row.amount);
                if (row.entry_type === 'REVERSAL') total_reversal_amount += amt;
                else if (row.entry_type === 'RECOVERY') total_recovered_amount += amt;
                else if (row.entry_type === 'WRITE_OFF') written_off_amount += amt;
                // ADJUSTMENT ignores for outstanding
            }

            const outstanding_chargeback_amount = total_reversal_amount - total_recovered_amount - written_off_amount;

            let status = 'OPEN';
            if (outstanding_chargeback_amount <= 0 && written_off_amount === 0) {
                status = 'RECOVERED';
            } else if (outstanding_chargeback_amount <= 0 && written_off_amount > 0) {
                status = 'WRITTEN_OFF';
            } else if (outstanding_chargeback_amount > 0 && total_recovered_amount > 0) {
                status = 'PARTIALLY_RECOVERED';
            }

            // Only update if not already VOID
            await client.query(`
                UPDATE chargeback_cases SET status = $1 WHERE id = $2 AND status != 'VOID'
            `, [status, chargebackCaseId]);

        } finally {
            if (!dbClient) client.release();
        }
    }

    public static async voidChargebackCase(user: AppUser, chargebackCaseId: string) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('Only ADMIN/OPS can void cases');
        await pool.query(`UPDATE chargeback_cases SET status = 'VOID' WHERE id = $1`, [chargebackCaseId]);
        return await this.getChargebackCaseDetail(user, chargebackCaseId);
    }

    private static getScopeCte(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        if (scopeType === 'GLOBAL') {
            if (user.role !== 'ADMIN' && user.role !== 'OPS') throw new Error('403 Forbidden: Global scope requires ADMIN or OPS');
            return `
                scoped_orgs AS (SELECT id as organization_id FROM organizations),
                scoped_users AS (SELECT id as user_id FROM users)
            `;
        }
        if (scopeType === 'ORG_DOWNLINE') {
            if (!user.organization_id) throw new Error('User has no organization');
            return `
                scoped_orgs AS (
                    SELECT id as organization_id FROM organizations WHERE id = '${user.organization_id}'
                ),
                scoped_users AS (
                    SELECT user_id FROM organization_memberships WHERE organization_id = '${user.organization_id}' AND is_active = true
                )
            `;
        }
        if (scopeType === 'MANAGER_DOWNLINE') {
            return `
                scoped_orgs AS (SELECT id as organization_id FROM organizations WHERE id = '${user.organization_id}'),
                scoped_users AS (
                    SELECT user_id FROM organization_memberships WHERE reports_to_user_id = '${user.id}' OR user_id = '${user.id}'
                )
            `;
        }
        throw new Error('Invalid scopeType');
    }

    private static getMetricsCte() {
        return `
            case_metrics AS (
                SELECT 
                    cc.id,
                    COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'REVERSAL'), 0) as total_reversal_amount,
                    COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'RECOVERY'), 0) as total_recovered_amount,
                    COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'WRITE_OFF'), 0) as written_off_amount,
                    (COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'REVERSAL'), 0) - COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'RECOVERY'), 0) - COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'WRITE_OFF'), 0)) as outstanding_chargeback_amount,
                    (COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'REVERSAL'), 0) - COALESCE(SUM(ce.amount) FILTER (WHERE ce.entry_type = 'RECOVERY'), 0)) as net_negative_impact,
                    MAX(pc.estimated_commission) as original_commission_amount,
                    MAX(u.first_name || ' ' || u.last_name) as agent_name
                FROM chargeback_cases cc
                LEFT JOIN chargeback_entries ce ON cc.id = ce.chargeback_case_id
                LEFT JOIN policy_commissions pc ON cc.policy_commission_id = pc.id
                LEFT JOIN users u ON cc.agent_id = u.id
                GROUP BY cc.id
            )
        `;
    }

    public static async getChargebackCaseDetail(user: AppUser, id: string) {
        const query = `
            WITH ${this.getScopeCte(user, (user.role === 'ADMIN' || user.role === 'OPS') ? 'GLOBAL' : 'ORG_DOWNLINE')},
            ${this.getMetricsCte()}
            SELECT 
                cc.*,
                cm.total_reversal_amount,
                cm.total_recovered_amount,
                cm.written_off_amount,
                cm.outstanding_chargeback_amount,
                cm.net_negative_impact,
                cm.original_commission_amount,
                cm.agent_name,
                (SELECT json_agg(row_to_json(e)) FROM (SELECT * FROM chargeback_entries WHERE chargeback_case_id = cc.id ORDER BY effective_at DESC) e) as entries
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE cc.id = $1
            AND (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
        `;
        const { rows } = await pool.query(query, [id]);
        return rows[0] || null;
    }

    public static async listChargebackCases(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                cc.*,
                cm.total_reversal_amount,
                cm.total_recovered_amount,
                cm.written_off_amount,
                cm.outstanding_chargeback_amount,
                cm.net_negative_impact,
                cm.original_commission_amount,
                cm.agent_name
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
        `;
        
        const params: any[] = [];
        if (filters.status) {
            params.push(filters.status);
            sql += ` AND cc.status = $${params.length}`;
        }
        if (filters.agent_id) {
            params.push(filters.agent_id);
            sql += ` AND cc.agent_id = $${params.length}`;
        }

        sql += ` ORDER BY cc.opened_at DESC`;
        const { rows } = await pool.query(sql, params);
        return rows;
    }

    public static async getChargebackOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                COUNT(*) as total_cases,
                COALESCE(SUM(cm.original_commission_amount), 0) as total_original_commission,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.written_off_amount), 0) as total_written_off,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as total_net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
        `;
        const { rows } = await pool.query(sql);
        return rows[0];
    }

    public static async getAgentChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                cc.agent_id,
                cm.agent_name,
                COUNT(*) as case_count,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            WHERE cc.agent_id IS NOT NULL 
              AND (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
            GROUP BY cc.agent_id, cm.agent_name
            ORDER BY total_outstanding DESC
        `;
        const { rows } = await pool.query(sql);
        return rows;
    }

    public static async getManagerChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                om.reports_to_user_id as manager_id,
                COALESCE(m.first_name || ' ' || m.last_name, 'No Manager') as manager_name,
                COUNT(cc.id) as case_count,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            JOIN users u ON cc.agent_id = u.id
            LEFT JOIN organization_memberships om ON u.id = om.user_id AND cc.organization_id = om.organization_id
            LEFT JOIN users m ON om.reports_to_user_id = m.id
            WHERE cc.agent_id IS NOT NULL 
              AND (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
            GROUP BY om.reports_to_user_id, manager_name
            ORDER BY total_outstanding DESC
        `;
        const { rows } = await pool.query(sql);
        return rows;
    }

    public static async getAgencyChargebackExposure(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        let sql = `
            WITH ${this.getScopeCte(user, scopeType)},
            ${this.getMetricsCte()}
            SELECT 
                cc.organization_id,
                o.name as organization_name,
                COUNT(cc.id) as case_count,
                COALESCE(SUM(cm.total_reversal_amount), 0) as total_reversals,
                COALESCE(SUM(cm.total_recovered_amount), 0) as total_recovered,
                COALESCE(SUM(cm.outstanding_chargeback_amount), 0) as total_outstanding,
                COALESCE(SUM(cm.net_negative_impact), 0) as net_negative_impact
            FROM chargeback_cases cc
            JOIN case_metrics cm ON cc.id = cm.id
            JOIN organizations o ON cc.organization_id = o.id
            WHERE (cc.organization_id IN (SELECT organization_id FROM scoped_orgs))
            GROUP BY cc.organization_id, o.name
            ORDER BY total_outstanding DESC
        `;
        const { rows } = await pool.query(sql);
        return rows;
    }
}
