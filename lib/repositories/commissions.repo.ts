import { PoolClient } from 'pg';
import { UpdateCommissionInput, CommissionDto, CommissionListFilters } from '../validators/commissions';

// System strictly internal. API explicitly exposes PATCH/GET solely.
export async function seedInitialCommissionBlock(client: PoolClient, policyId: string, agentId: string): Promise<CommissionDto> {
    const { rows } = await client.query(
        `INSERT INTO policy_commissions (policy_id, agent_id, commission_status)
         VALUES ($1, $2, 'EXPECTED')
         RETURNING *;`,
        [policyId, agentId]
    );
    return rows[0] as CommissionDto;
}

export async function updateCommission(client: PoolClient, id: string, data: UpdateCommissionInput): Promise<CommissionDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.status) { updates.push(`commission_status = $${idx++}`); values.push(data.status); }
    if (data.expected_commission !== undefined) { updates.push(`estimated_commission = $${idx++}`); values.push(data.expected_commission); }
    if (data.paid_commission !== undefined) { updates.push(`paid_commission = $${idx++}`); values.push(data.paid_commission); }
    if (data.carrier_statement_date !== undefined) { updates.push(`carrier_statement_date = $${idx++}`); values.push(data.carrier_statement_date); }
    
    updates.push(`updated_at = NOW()`);
    
    // Safety guard falling back if patch is empty
    if (updates.length === 1) throw new Error("No fields provided for Commission update.");

    const { rows } = await client.query(`UPDATE policy_commissions SET ${updates.join(', ')} WHERE id = $1 RETURNING *;`, values);
    return rows[0] as CommissionDto;
}

export async function getCommissionById(client: PoolClient, id: string): Promise<CommissionDto | null> {
    const { rows } = await client.query(`SELECT * FROM policy_commissions WHERE id = $1`, [id]);
    return (rows[0] as CommissionDto) || null;
}

export async function fetchCommissionsList(client: PoolClient, filters: CommissionListFilters): Promise<{ items: CommissionDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    if (filters.status) { queryClause += `AND commission_status = $${idx++} `; values.push(filters.status); }
    if (filters.agentId) { queryClause += `AND agent_id = $${idx++} `; values.push(filters.agentId); }
    if (filters.policyId) { queryClause += `AND policy_id = $${idx++} `; values.push(filters.policyId); }

    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT *, COUNT(*) OVER() AS __total_count FROM policy_commissions ${queryClause} ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'} LIMIT $${idx} OFFSET $${idx + 1}`, 
        values
    );
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    return { items: rows as CommissionDto[], total }; 
}
