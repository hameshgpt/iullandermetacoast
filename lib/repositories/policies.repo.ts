import { PoolClient } from 'pg';
import { CreatePolicyInput, UpdatePolicyInput, PolicyDto, PolicyListFilters } from '../validators/policies';

export async function insertPolicy(
    client: PoolClient, 
    data: Omit<CreatePolicyInput, 'policy_number'> & { agent_id: string, client_id: string, carrier_id: string, encrypted_policy_number: string, product_type: string, face_amount: number | null, monthly_premium: number, annual_premium: number }
): Promise<PolicyDto> {
    const { rows } = await client.query(
        `INSERT INTO policies 
         (application_id, agent_id, client_id, carrier_id, policy_number, product_type, face_amount, monthly_premium, annual_premium, effective_date, placed_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) 
         RETURNING id, application_id, client_id, agent_id, carrier_id, product_type, face_amount, monthly_premium, annual_premium, status, effective_date, placed_date, created_at, updated_at;`,
        [data.application_id, data.agent_id, data.client_id, data.carrier_id, data.encrypted_policy_number, data.product_type, data.face_amount, data.monthly_premium, data.annual_premium, data.effective_date || null, data.placed_date || null, data.status]
    );
    return rows[0] as PolicyDto;
}

export async function updatePolicy(client: PoolClient, id: string, data: UpdatePolicyInput): Promise<PolicyDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.status) {
        updates.push(`status = $${idx++}`);
        values.push(data.status);

        // Auto-stamp cancelled limits synchronously matching Persistency parameters flawlessly
        if (['CANCELLED', 'LAPSED'].includes(data.status)) {
             updates.push(`cancelled_at = NOW()`);
        } else if (data.status === 'IN_FORCE') {
             updates.push(`cancelled_at = NULL`); // Recapture restoration accurately securely
        }
    }
    if (data.effective_date) { updates.push(`effective_date = $${idx++}`); values.push(data.effective_date); }
    if (data.placed_date) { updates.push(`placed_date = $${idx++}`); values.push(data.placed_date); }

    updates.push(`updated_at = NOW()`);
    
    const { rows } = await client.query(
        `UPDATE policies SET ${updates.join(', ')} WHERE id = $1 
         RETURNING id, application_id, client_id, agent_id, carrier_id, product_type, face_amount, monthly_premium, annual_premium, status, effective_date, placed_date, created_at, updated_at;`, 
        values
    );
    return rows[0] as PolicyDto;
}

export async function getPolicyById(client: PoolClient, id: string): Promise<PolicyDto | null> {
    const { rows } = await client.query(
        `SELECT id, application_id, client_id, agent_id, carrier_id, product_type, face_amount, monthly_premium, annual_premium, status, effective_date, placed_date, created_at, updated_at 
         FROM policies WHERE id = $1`, [id]
    );
    return (rows[0] as PolicyDto) || null;
}

export async function fetchPoliciesList(client: PoolClient, filters: PolicyListFilters): Promise<{ items: PolicyDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    if (filters.status) { queryClause += `AND status = $${idx++} `; values.push(filters.status); }
    if (filters.agentId) { queryClause += `AND agent_id = $${idx++} `; values.push(filters.agentId); }
    if (filters.clientId) { queryClause += `AND client_id = $${idx++} `; values.push(filters.clientId); }
    if (filters.applicationId) { queryClause += `AND application_id = $${idx++} `; values.push(filters.applicationId); }

    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT id, application_id, client_id, agent_id, carrier_id, product_type, face_amount, monthly_premium, annual_premium, status, effective_date, placed_date, created_at, updated_at, COUNT(*) OVER() AS __total_count 
         FROM policies 
         ${queryClause}
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $${idx} OFFSET $${idx + 1}`, values
    );
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    return { items: rows as PolicyDto[], total }; 
}
