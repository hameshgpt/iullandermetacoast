import { PoolClient } from 'pg';
import { LeadDto, CreateLeadInput, LeadListFilters, UpdateLeadInput } from '../validators/leads';

export async function insertLead(client: PoolClient, data: CreateLeadInput): Promise<LeadDto> {
    const { rows } = await client.query(
        `INSERT INTO leads 
         (assigned_agent_id, source_id, first_name, last_name, phone, phone_normalized, email, email_normalized, address_line_1, address_line_2, city, state, zip, date_of_birth)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) 
         RETURNING id, first_name, last_name, phone, email, status, disposition, assigned_agent_id, is_duplicate, created_at;`,
        [
          data.assigned_agent_id || null, data.source_id || null, data.first_name, data.last_name, 
          data.phone || null, data.phone?.replace(/\\D/g, '') || null, data.email || null, data.email?.toLowerCase() || null,
          data.address_line_1 || null, data.address_line_2 || null, data.city || null, data.state || null, data.zip || null, data.date_of_birth || null
        ]
    );
    return rows[0] as LeadDto;
}

export async function getLeadById(client: PoolClient, id: string): Promise<LeadDto | null> {
    const { rows } = await client.query(
        `SELECT id, first_name, last_name, phone, email, status, disposition, assigned_agent_id, is_duplicate, created_at 
         FROM leads WHERE id = $1`, [id]
    );
    return (rows[0] as LeadDto) || null;
}

export async function fetchLeadsList(client: PoolClient, filters: LeadListFilters): Promise<{ items: LeadDto[], total: number }> {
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
        `SELECT id, first_name, last_name, phone, email, status, disposition, assigned_agent_id, is_duplicate, created_at 
         FROM leads 
         ${queryClause}
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $${idx} OFFSET $${idx + 1}`, values
    );
    
    let countClause = `WHERE 1=1 `
    const countValues: any[] = [];
    if (filters.agentId) { countClause += `AND assigned_agent_id = $1 `; countValues.push(filters.agentId); }
    const { rows: countRows } = await client.query(`SELECT COUNT(*) as total FROM leads ${countClause}`, countValues);
    
    return { 
        items: rows as LeadDto[], 
        total: parseInt(countRows[0].total, 10) 
    };
}
