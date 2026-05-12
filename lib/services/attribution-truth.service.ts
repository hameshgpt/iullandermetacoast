import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';

export class AttributionTruthService {
    private static timezoneOffset = `AT TIME ZONE 'America/New_York'`;
    private static businessDate = `(NOW() AT TIME ZONE 'America/New_York')::date`;

    private static getScopeCte(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE', params: any[]) {
        const userId = user.id;
        const orgId = (user as any).organization_id;

        let whereClause = '';
        switch (scopeType) {
            case 'GLOBAL':
                whereClause = '1=1';
                break;
            case 'ORG_DOWNLINE':
                params.push(orgId);
                whereClause = `u.id IN (SELECT user_id FROM organization_memberships WHERE organization_id = $${params.length})`;
                break;
            case 'MANAGER_DOWNLINE':
                params.push(userId);
                whereClause = `u.id IN (
                    WITH RECURSIVE downline AS (
                        SELECT id FROM users WHERE id = $${params.length}
                        UNION
                        SELECT u.id FROM users u INNER JOIN downline d ON u.manager_id = d.id
                    )
                    SELECT id FROM downline
                )`;
                break;
        }

        return `
            WITH scoped_users AS (
                SELECT u.id as agent_id, u.manager_id, om.organization_id 
                FROM users u
                LEFT JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                WHERE ${whereClause}
            )
        `;
    }

    public static async listSpendBatches(user: AppUser) {
        const res = await pool.query(`
            SELECT * FROM paid_media_spend_batches
            ORDER BY imported_at DESC
        `);
        return res.rows;
    }

    public static async getSpendBatchDetail(user: AppUser, batchId: string) {
        const batchRes = await pool.query(`SELECT * FROM paid_media_spend_batches WHERE id = $1`, [batchId]);
        const rowsRes = await pool.query(`SELECT * FROM paid_media_spend_rows WHERE batch_id = $1`, [batchId]);
        const allocRes = await pool.query(`
            SELECT sa.*, sr.spend_date, sr.source_platform 
            FROM spend_allocations sa 
            JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id 
            WHERE sr.batch_id = $1
        `, [batchId]);

        return {
            batch: batchRes.rows[0],
            rows: rowsRes.rows,
            allocations: allocRes.rows
        };
    }

    public static async reconcileSpendBatch(user: AppUser, batchId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Calculate allocated sum for this batch
            const allocRes = await client.query(`
                SELECT COALESCE(SUM(sa.allocated_amount), 0) as total_allocated
                FROM spend_allocations sa
                JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                WHERE sr.batch_id = $1
            `, [batchId]);
            const allocated = Number(allocRes.rows[0].total_allocated);

            // Get raw total
            const batchRes = await client.query(`SELECT raw_total_spend FROM paid_media_spend_batches WHERE id = $1`, [batchId]);
            if (batchRes.rows.length === 0) throw new Error('Batch not found');
            const raw = Number(batchRes.rows[0].raw_total_spend);

            const unallocated = raw - allocated;
            
            // Reconcile and emit event
            await client.query(`
                UPDATE paid_media_spend_batches
                SET allocated_total_spend = $1, unallocated_total_spend = $2, status = 'RECONCILED'
                WHERE id = $3
            `, [allocated, unallocated, batchId]);

            await client.query(`
                INSERT INTO system_events (event_type, entity_type, entity_id, payload)
                VALUES ('SPEND_BATCH_RECONCILED', 'PAID_MEDIA_SPEND_BATCH', $1, $2)
            `, [batchId, JSON.stringify({ raw, allocated, unallocated, user_id: user.id })]);

            await client.query('COMMIT');
            return { raw, allocated, unallocated };
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    public static async allocateSpendBatch(user: AppUser, batchId: string, allocations: any[]) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            for (const alloc of allocations) {
                if (Number(alloc.allocated_amount) < 0) {
                    throw new Error('Negative allocations are not permitted');
                }
                
                const rowRes = await client.query(`
                    SELECT spend_amount, COALESCE((SELECT SUM(allocated_amount) FROM spend_allocations WHERE spend_row_id = $1), 0) as current_allocated 
                    FROM paid_media_spend_rows WHERE id = $1 AND batch_id = $2
                `, [alloc.spend_row_id, batchId]);
                
                if (rowRes.rows.length === 0) throw new Error('Invalid spend_row_id or batch mismatch');
                const row = rowRes.rows[0];
                const newTotal = Number(row.current_allocated) + Number(alloc.allocated_amount);
                
                if (newTotal > Number(row.spend_amount)) {
                    throw new Error(`Over-allocation: cannot allocate ${alloc.allocated_amount} on row with available balance ${Number(row.spend_amount) - Number(row.current_allocated)}`);
                }

                await client.query(`
                    INSERT INTO spend_allocations (
                        spend_row_id, agent_id, organization_id, application_id, policy_id, allocation_basis, allocated_amount, notes, allocated_by_user_id
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                `, [
                    alloc.spend_row_id, alloc.agent_id || null, alloc.organization_id || null, 
                    alloc.application_id || null, alloc.policy_id || null, 
                    alloc.allocation_basis || 'MANUAL', alloc.allocated_amount, 
                    alloc.notes, user.id
                ]);
            }
            await client.query('COMMIT');
            return await this.reconcileSpendBatch(user, batchId);
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    public static async importSpendBatch(user: AppUser, data: any) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const batchRes = await client.query(`
                INSERT INTO paid_media_spend_batches (
                    source_platform, batch_name, raw_total_spend, imported_by_user_id, status, notes
                ) VALUES ($1, $2, $3, $4, 'IMPORTED', $5) RETURNING id
            `, [data.source_platform, data.batch_name, data.raw_total_spend, user.id, data.notes]);
            const batchId = batchRes.rows[0].id;

            for (const row of data.rows) {
                await client.query(`
                    INSERT INTO paid_media_spend_rows (
                        batch_id, source_platform, spend_date, spend_amount, campaign_name, source_account_id, metadata
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                `, [batchId, data.source_platform, row.spend_date, row.spend_amount, row.campaign_name, row.source_account_id, JSON.stringify(row.metadata || {})]);
            }
            await client.query('COMMIT');
            return await this.reconcileSpendBatch(user, batchId);
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    public static async getUnallocatedSpendQueue(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' = 'GLOBAL') {
        const params: any[] = [];
        let scopeCte = '';
        if (scopeType !== 'GLOBAL') {
            scopeCte = this.getScopeCte(user, scopeType, params) + `, `;
        } else {
            scopeCte = `WITH `;
        }

        let scopeWhere = '';
        if (scopeType !== 'GLOBAL') {
            scopeWhere = `
                AND (
                    (sr.metadata->>'agent_id')::uuid IN (SELECT agent_id FROM scoped_users)
                    OR (sr.metadata->>'organization_id')::uuid IN (SELECT organization_id FROM scoped_users)
                    OR sr.id IN (SELECT spend_row_id FROM spend_allocations sa WHERE sa.agent_id IN (SELECT agent_id FROM scoped_users))
                    OR sr.id IN (SELECT spend_row_id FROM spend_allocations sa WHERE sa.organization_id IN (SELECT organization_id FROM scoped_users))
                )
            `;
        }

        const query = `
            ${scopeCte}
            unallocated_rows AS (
                SELECT 
                    sr.*,
                    COALESCE((SELECT SUM(allocated_amount) FROM spend_allocations sa WHERE sa.spend_row_id = sr.id), 0) as allocated_amount,
                    sr.spend_amount - COALESCE((SELECT SUM(allocated_amount) FROM spend_allocations sa WHERE sa.spend_row_id = sr.id), 0) as unallocated_amount
                FROM paid_media_spend_rows sr
                WHERE sr.spend_amount > COALESCE((SELECT SUM(allocated_amount) FROM spend_allocations sa WHERE sa.spend_row_id = sr.id), 0)
                ${scopeWhere}
            )
            SELECT * FROM unallocated_rows
            ORDER BY spend_date DESC
        `;
        
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getAmbiguousSpendRows(user: AppUser) {
        const res = await pool.query(`
            SELECT sr.*, pb.batch_name 
            FROM paid_media_spend_rows sr
            JOIN paid_media_spend_batches pb ON sr.batch_id = pb.id
            WHERE sr.metadata->>'is_ambiguous' = 'true'
               OR sr.id IN (
                   SELECT spend_row_id 
                   FROM spend_allocations 
                   WHERE allocation_basis = 'UNALLOCATED' AND notes ILIKE '%ambiguous%'
               )
            ORDER BY sr.spend_date DESC
        `);
        return res.rows;
    }

    private static buildAttributionQuery(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE', groupBy: 'agent_id' | 'manager_id' | 'organization_id' | 'carrier_id' | 'global') {
        const params: any[] = [];
        let dateFilter = '';
        if (filters.issue_date_from) {
            params.push(filters.issue_date_from);
            dateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date >= $${params.length}::date`;
        }
        if (filters.issue_date_to) {
            params.push(filters.issue_date_to);
            dateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date <= $${params.length}::date`;
        }

        let selectGroup = '';
        let joinGroup = '';
        let groupByClause = '';
        
        if (groupBy === 'agent_id') {
            selectGroup = `su.agent_id as grouping_id, MAX(u.first_name || ' ' || u.last_name) as grouping_name`;
            joinGroup = `JOIN users u ON su.agent_id = u.id`;
            groupByClause = `GROUP BY su.agent_id`;
        } else if (groupBy === 'manager_id') {
            selectGroup = `su.manager_id as grouping_id, MAX(m.first_name || ' ' || m.last_name) as grouping_name`;
            joinGroup = `LEFT JOIN users m ON su.manager_id = m.id`;
            groupByClause = `GROUP BY su.manager_id`;
        } else if (groupBy === 'organization_id') {
            selectGroup = `su.organization_id as grouping_id, MAX(o.name) as grouping_name`;
            joinGroup = `LEFT JOIN organizations o ON su.organization_id = o.id`;
            groupByClause = `GROUP BY su.organization_id`;
        } else if (groupBy === 'carrier_id') {
            selectGroup = `p.carrier_id as grouping_id, MAX(c.name) as grouping_name`;
            joinGroup = `LEFT JOIN carriers c ON p.carrier_id = c.id`;
            groupByClause = `GROUP BY p.carrier_id`;
        } else {
            selectGroup = `'global' as grouping_id, 'Global' as grouping_name`;
            groupByClause = ``;
        }

        const query = `
            ${this.getScopeCte(user, scopeType, params)},
            spend_metrics AS (
                SELECT 
                    sa.agent_id,
                    SUM(sa.allocated_amount) as allocated_total_spend
                FROM spend_allocations sa
                JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
                WHERE 1=1 ${dateFilter}
                GROUP BY sa.agent_id
            ),
            policy_metrics AS (
                SELECT 
                    p.agent_id,
                    ${groupBy === 'carrier_id' ? 'p.carrier_id,' : ''}
                    COUNT(DISTINCT p.id) as attributed_issued_policies,
                    COUNT(DISTINCT CASE WHEN p.retention_status = 'IN_FORCE' THEN p.id END) as attributed_placed_policies
                FROM policies p
                INNER JOIN scoped_users su ON p.agent_id = su.agent_id
                WHERE EXISTS (
                    SELECT 1 FROM attribution_links al WHERE al.policy_id = p.id AND al.is_canonical = true
                ) OR EXISTS (
                    SELECT 1 FROM spend_allocations sa WHERE sa.policy_id = p.id
                )
                GROUP BY p.agent_id ${groupBy === 'carrier_id' ? ', p.carrier_id' : ''}
            )
            SELECT 
                ${selectGroup},
                SUM(COALESCE(sm.allocated_total_spend, 0))::numeric(12,2) as allocated_total_spend,
                SUM(COALESCE(pm.attributed_issued_policies, 0))::int as attributed_issued_policies,
                SUM(COALESCE(pm.attributed_placed_policies, 0))::int as attributed_placed_policies,
                CASE WHEN SUM(COALESCE(pm.attributed_issued_policies, 0)) > 0 
                     THEN (SUM(COALESCE(sm.allocated_total_spend, 0)) / SUM(COALESCE(pm.attributed_issued_policies, 0)))::numeric(12,2) 
                     ELSE 0.00 END as cpa_issued,
                CASE WHEN SUM(COALESCE(pm.attributed_placed_policies, 0)) > 0 
                     THEN (SUM(COALESCE(sm.allocated_total_spend, 0)) / SUM(COALESCE(pm.attributed_placed_policies, 0)))::numeric(12,2) 
                     ELSE 0.00 END as cpa_placed
            FROM scoped_users su
            ${joinGroup}
            LEFT JOIN spend_metrics sm ON su.agent_id = sm.agent_id
            ${groupBy === 'carrier_id' 
                ? 'INNER JOIN policy_metrics pm ON su.agent_id = pm.agent_id' 
                : 'LEFT JOIN policy_metrics pm ON su.agent_id = pm.agent_id'}
            ${groupByClause}
            ORDER BY allocated_total_spend DESC NULLS LAST
        `;

        return { query, params };
    }

    public static async getAttributionOverview(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const { query, params } = this.buildAttributionQuery(user, filters, scopeType, 'global');
        const res = await pool.query(query, params);
        const overview = res.rows[0] || {};
        
        const unallocParams: any[] = [];
        let dateFilter = '';
        if (filters.issue_date_from) {
            unallocParams.push(filters.issue_date_from);
            dateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date >= $${unallocParams.length}::date`;
        }
        if (filters.issue_date_to) {
            unallocParams.push(filters.issue_date_to);
            dateFilter += ` AND (sr.spend_date::timestamp ${this.timezoneOffset})::date <= $${unallocParams.length}::date`;
        }
        
        let scopeWhere = '';
        if (scopeType !== 'GLOBAL') {
            scopeWhere = `
                AND (
                    (sr.metadata->>'agent_id')::uuid IN (SELECT agent_id FROM scoped_users)
                    OR (sr.metadata->>'organization_id')::uuid IN (SELECT organization_id FROM scoped_users)
                    OR sr.id IN (SELECT spend_row_id FROM spend_allocations sa WHERE sa.agent_id IN (SELECT agent_id FROM scoped_users))
                    OR sr.id IN (SELECT spend_row_id FROM spend_allocations sa WHERE sa.organization_id IN (SELECT organization_id FROM scoped_users))
                )
            `;
        }

        const unallocQuery = `
            ${scopeType !== 'GLOBAL' ? this.getScopeCte(user, scopeType, unallocParams) + ',' : 'WITH '}
            unallocated_rows AS (
                SELECT 
                    sr.spend_amount - COALESCE((SELECT SUM(allocated_amount) FROM spend_allocations sa WHERE sa.spend_row_id = sr.id), 0) as unallocated_amount
                FROM paid_media_spend_rows sr
                WHERE sr.spend_amount > COALESCE((SELECT SUM(allocated_amount) FROM spend_allocations sa WHERE sa.spend_row_id = sr.id), 0)
                ${dateFilter}
                ${scopeWhere}
            )
            SELECT SUM(unallocated_amount) as unallocated_total FROM unallocated_rows
        `;
        
        const unallocRes = await pool.query(unallocQuery, unallocParams);
        const unallocated = Number(unallocRes.rows[0]?.unallocated_total || 0);
        const allocated = Number(overview.allocated_total_spend || 0);

        return {
            ...overview,
            raw_total_spend: allocated + unallocated,
            unallocated_total_spend: unallocated
        };
    }

    public static async getAgentAttribution(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const { query, params } = this.buildAttributionQuery(user, filters, scopeType, 'agent_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getManagerAttribution(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const { query, params } = this.buildAttributionQuery(user, filters, scopeType, 'manager_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getAgencyAttribution(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const { query, params } = this.buildAttributionQuery(user, filters, scopeType, 'organization_id');
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async getCarrierAttribution(user: AppUser, filters: any, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE') {
        const { query, params } = this.buildAttributionQuery(user, filters, scopeType, 'carrier_id');
        const res = await pool.query(query, params);
        return res.rows;
    }
}
