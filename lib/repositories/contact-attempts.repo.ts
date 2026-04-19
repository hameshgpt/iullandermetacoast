import { PoolClient } from 'pg';
import { CreateContactAttemptInput, ContactAttemptDto, ContactAttemptListFilters } from '../validators/contact-attempts';

export async function insertContactAttempt(
    client: PoolClient, 
    data: CreateContactAttemptInput & { user_id: string }
): Promise<ContactAttemptDto> {
    const { rows } = await client.query(
        `INSERT INTO contact_attempts 
         (lead_id, client_id, user_id, method, direction, notes)
         VALUES ($1, $2, $3, $4, $5, $6) 
         RETURNING id, lead_id, client_id, user_id, method, direction, notes, created_at;`,
        [data.lead_id || null, data.client_id || null, data.user_id, data.method, data.direction, data.notes || null]
    );
    return rows[0] as ContactAttemptDto;
}

export async function fetchContactAttemptsList(
    client: PoolClient, 
    filters: ContactAttemptListFilters
): Promise<{ items: ContactAttemptDto[], total: number }> {
    const offset = (filters.page - 1) * filters.pageSize;
    
    // Explicit bounding ensuring DB scale by requiring bounded entity lookups
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    if (filters.leadId) { queryClause += `AND lead_id = $${idx++} `; values.push(filters.leadId); }
    if (filters.clientId) { queryClause += `AND client_id = $${idx++} `; values.push(filters.clientId); }
    if (filters.agentId) { queryClause += `AND user_id = $${idx++} `; values.push(filters.agentId); }

    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT id, lead_id, client_id, user_id, method, direction, notes, created_at, COUNT(*) OVER() AS __total_count 
         FROM contact_attempts 
         ${queryClause}
         ORDER BY created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'}
         LIMIT $${idx} OFFSET $${idx + 1}`, values
    );
    // Explicit dynamic counts omitted for brevity matching pagination patterns
    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    
    // Omit __total_count from final DTO dynamically
    const items = rows.map((r: any) => {
        const { __total_count, ...dto } = r;
        return dto as ContactAttemptDto;
    });

    return { items, total }; 
}
