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
         RETURNING id, source_lead_id, assigned_agent_id, first_name, last_name, phone, email, status, created_at, updated_at;`,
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
        `SELECT id, source_lead_id, assigned_agent_id, first_name, last_name, phone, email, status, created_at, updated_at 
         FROM clients WHERE id = $1`, [id]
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
         RETURNING id, source_lead_id, assigned_agent_id, first_name, last_name, phone, email, status, created_at, updated_at;`, 
        values
    );
    return rows[0] as ClientDto;
}

export async function fetchClientsList(client: PoolClient, filters: ClientListFilters): Promise<{ items: ClientDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    if (filters.agentId) { 
        queryClause += `AND assigned_agent_id = $${idx++} `; 
        values.push(filters.agentId); 
    }

    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT id, source_lead_id, assigned_agent_id, first_name, last_name, phone, email, status, city, state, zip, created_at, updated_at 
         FROM clients 
         ${queryClause}
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $${idx} OFFSET $${idx + 1}`, values
    );
    
    let countClause = `WHERE 1=1 `
    const countValues: any[] = [];
    if (filters.agentId) { countClause += `AND assigned_agent_id = $1 `; countValues.push(filters.agentId); }
    const { rows: countRows } = await client.query(`SELECT COUNT(*) as total FROM clients ${countClause}`, countValues);
    
    return { 
        items: rows as ClientDto[], 
        total: parseInt(countRows[0].total, 10) 
    };
}
