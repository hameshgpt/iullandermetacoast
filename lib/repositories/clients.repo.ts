import { PoolClient } from 'pg';
import { CreateClientInput, UpdateClientInput, ClientDto, ClientListFilters } from '../validators/clients';

export async function insertClient(
    client: PoolClient, 
    data: Omit<CreateClientInput, 'date_of_birth'> & { assigned_agent_id: string, encrypted_dob: string | null }
): Promise<ClientDto> {
    const { rows } = await client.query(
        `INSERT INTO clients 
         (source_lead_id, assigned_agent_id, first_name, last_name, phone, phone_normalized, email, email_normalized, 
          address_line_1, address_line_2, city, state, zip, encrypted_dob)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) 
         RETURNING id, source_lead_id, assigned_agent_id, first_name, last_name, phone, phone_normalized, email, status, state, city, zip, created_at, updated_at;`,
        [
          data.source_lead_id || null, data.assigned_agent_id, data.first_name, data.last_name, 
          data.phone || null, data.phone?.replace(/\\D/g, '') || null, data.email || null, data.email?.toLowerCase() || null,
          data.address_line_1 || null, data.address_line_2 || null, data.city || null, data.state || null, data.zip || null, 
          data.encrypted_dob
        ]
    );
    return rows[0] as ClientDto;
}

export async function getClientById(client: PoolClient, id: string): Promise<ClientDto | null> {
    const { rows } = await client.query(
        `SELECT c.id, c.source_lead_id, c.assigned_agent_id, c.first_name, c.last_name, c.phone, c.phone_normalized, c.email, c.status, c.state, c.city, c.zip, c.address_line_1, c.address_line_2, c.encrypted_dob, c.created_at, c.updated_at,
                u.first_name || ' ' || u.last_name AS agent_name
         FROM clients c
         LEFT JOIN users u ON u.id = c.assigned_agent_id
         WHERE c.id = $1`, [id]
    );
    return (rows[0] as ClientDto) || null;
}

export async function updateClient(client: PoolClient, id: string, data: Partial<Omit<UpdateClientInput, 'date_of_birth'> & { encrypted_dob: string | null }>): Promise<ClientDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.status) { updates.push(`status = $${idx++}`); values.push(data.status); }
    if (data.encrypted_dob !== undefined) { updates.push(`encrypted_dob = $${idx++}`); values.push(data.encrypted_dob); }
    if (data.first_name !== undefined) { updates.push(`first_name = $${idx++}`); values.push(data.first_name); }
    if (data.last_name !== undefined) { updates.push(`last_name = $${idx++}`); values.push(data.last_name); }
    if (data.phone !== undefined) { 
        updates.push(`phone = $${idx++}`); values.push(data.phone); 
        updates.push(`phone_normalized = $${idx++}`); values.push(data.phone?.replace(/\D/g, '') || null);
    }
    if (data.email !== undefined) { 
        updates.push(`email = $${idx++}`); values.push(data.email); 
        updates.push(`email_normalized = $${idx++}`); values.push(data.email?.toLowerCase() || null);
    }
    if (data.address_line_1 !== undefined) { updates.push(`address_line_1 = $${idx++}`); values.push(data.address_line_1); }
    if (data.address_line_2 !== undefined) { updates.push(`address_line_2 = $${idx++}`); values.push(data.address_line_2); }
    if (data.city !== undefined) { updates.push(`city = $${idx++}`); values.push(data.city); }
    if (data.state !== undefined) { updates.push(`state = $${idx++}`); values.push(data.state); }
    if (data.zip !== undefined) { updates.push(`zip = $${idx++}`); values.push(data.zip); }
    if (data.assigned_agent_id !== undefined) { updates.push(`assigned_agent_id = $${idx++}`); values.push(data.assigned_agent_id); }
    
    // Add additional properties here...
    
    updates.push(`updated_at = NOW()`);
    
    const { rows } = await client.query(
        `UPDATE clients SET ${updates.join(', ')} WHERE id = $1 
         RETURNING id, source_lead_id, assigned_agent_id, first_name, last_name, phone, phone_normalized, email, status, state, city, zip, created_at, updated_at;`, 
        values
    );
    return rows[0] as ClientDto;
}

export async function fetchClientsList(client: PoolClient, filters: ClientListFilters): Promise<{ items: ClientDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    // Build WHERE clause with c. prefix for the joined query
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    if (filters.agentId) { 
        queryClause += `AND c.assigned_agent_id = $${idx++} `; 
        values.push(filters.agentId); 
    }

    if ((filters as any).agentIds && (filters as any).agentIds.length > 0) {
        const placeholders = (filters as any).agentIds.map((_: any, i: number) => `$${idx + i}`).join(', ');
        queryClause += `AND c.assigned_agent_id IN (${placeholders}) `;
        values.push(...(filters as any).agentIds);
        idx += (filters as any).agentIds.length;
    }

    if (filters.status) {
        queryClause += `AND c.status = $${idx++} `;
        values.push(filters.status);
    }

    if (filters.search) {
        const searchPattern = `%${filters.search}%`;
        queryClause += `AND (c.first_name ILIKE $${idx} OR c.last_name ILIKE $${idx} OR c.email ILIKE $${idx} OR c.phone ILIKE $${idx} OR c.phone_normalized ILIKE $${idx} OR (c.first_name || ' ' || c.last_name) ILIKE $${idx}) `;
        idx++;
        values.push(searchPattern);
    }

    // Snapshot for count query (strip c. prefix since count query is on bare clients table)
    const countValues = [...values];
    const countClause = queryClause.replace(/\bc\./g, '');

    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT c.id, c.source_lead_id, c.assigned_agent_id, c.first_name, c.last_name, c.phone, c.phone_normalized, c.email, c.status, c.city, c.state, c.zip, c.created_at, c.updated_at,
                u.first_name || ' ' || u.last_name AS agent_name,
                COALESCE(pa.policy_count, 0)::int AS policy_count,
                COALESCE(pa.active_ap, 0)::float AS active_ap
         FROM clients c
         LEFT JOIN users u ON u.id = c.assigned_agent_id
         LEFT JOIN LATERAL (
             SELECT COUNT(*)::int AS policy_count, COALESCE(SUM(p.annual_premium), 0) AS active_ap
             FROM policies p WHERE p.client_id = c.id AND p.status IN ('ACTIVE', 'IN_FORCE')
         ) pa ON true
         ${queryClause}
         ORDER BY c.created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $${idx} OFFSET $${idx + 1}`, values
    );
    
    const { rows: countRows } = await client.query(`SELECT COUNT(*) as total FROM clients ${countClause}`, countValues);
    
    return { 
        items: rows as ClientDto[], 
        total: parseInt(countRows[0].total, 10) 
    };
}
