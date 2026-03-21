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
    // Parameterized SQL dynamically built
    const { rows } = await client.query(
        `SELECT id, first_name, last_name, phone, email, status, disposition, assigned_agent_id, is_duplicate, created_at 
         FROM leads 
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $1 OFFSET $2`, [filters.pageSize, offset]
    );
    const { rows: countRows } = await client.query(`SELECT COUNT(*) as total FROM leads`);
    
    return { 
        items: rows as LeadDto[], 
        total: parseInt(countRows[0].total, 10) 
    };
}
