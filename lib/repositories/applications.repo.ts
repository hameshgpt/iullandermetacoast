import { PoolClient } from 'pg';
import { CreateApplicationInput, UpdateApplicationInput, ApplicationDto } from '../validators/applications';

export const APPLICATION_PROJECTION = `
    id, client_id, agent_id, carrier_id, product_type, status,
    annual_premium, monthly_premium, face_amount, term_years, product_variant,
    payment_timing, scheduled_draft_date, submission_date, state_written,
    is_eligible_for_ranking, referred_to_underwriting, referred_to_underwriting_at,
    previous_carrier_raw, previous_carrier_id, existing_policy_number, existing_face_amount, existing_monthly_premium, existing_annual_premium,
    lead_source_id, created_at, updated_at
`;

export async function insertApplication(client: PoolClient, data: CreateApplicationInput & { assigned_agent_id: string, annual_premium: number, existing_annual_premium?: number, is_eligible_for_ranking?: boolean }): Promise<ApplicationDto> {
    const { rows } = await client.query(
        `INSERT INTO applications 
         (client_id, agent_id, carrier_id, product_type, face_amount, term_years, product_variant, monthly_premium, annual_premium, payment_timing, scheduled_draft_date, submission_date, state_written, referred_to_underwriting, referred_to_underwriting_at, previous_carrier_raw, previous_carrier_id, existing_policy_number, existing_face_amount, existing_monthly_premium, existing_annual_premium, lead_source_id, is_eligible_for_ranking)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CASE WHEN $14 = true THEN NOW() ELSE NULL END, $15, $16, $17, $18, $19, $20, $21, $22) 
         RETURNING ${APPLICATION_PROJECTION};`,
        [
          data.client_id, data.assigned_agent_id, data.carrier_id, data.product_type, 
          data.face_amount || null, data.term_years || null, data.product_variant || null, data.monthly_premium, data.annual_premium, data.payment_timing, 
          data.scheduled_draft_date || null, data.submission_date || null, data.state_written || null,
          data.referred_to_underwriting || false,
          data.previous_carrier_raw || null, data.previous_carrier_id || null, data.existing_policy_number || null, data.existing_face_amount || null, data.existing_monthly_premium || null, data.existing_annual_premium || null,
          data.lead_source_id || null,
          data.is_eligible_for_ranking || false
        ]
    );
    return rows[0] as ApplicationDto;
}

export async function updateApplication(client: PoolClient, id: string, data: UpdateApplicationInput): Promise<ApplicationDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.status) { updates.push(`status = $${idx++}`); values.push(data.status); }
    
    // Explicit Underwriting State Transitions
    if (data.referred_to_underwriting !== undefined) { 
        updates.push(`referred_to_underwriting = $${idx++}`); 
        values.push(data.referred_to_underwriting);

        if (data.referred_to_underwriting === true) {
             // Only set timestamp explicitly if previously null (ensuring original referral time holds across updates)
             updates.push(`referred_to_underwriting_at = COALESCE(referred_to_underwriting_at, NOW())`);
        } else {
             // Null out on false as commanded for current-state semantics logic
             updates.push(`referred_to_underwriting_at = NULL`);
        }
    }
    
    updates.push(`updated_at = NOW()`);
    
    const { rows } = await client.query(
        `UPDATE applications SET ${updates.join(', ')} WHERE id = $1 RETURNING ${APPLICATION_PROJECTION}`, values
    );
    return rows[0] as ApplicationDto;
}

export async function getApplicationById(client: PoolClient, id: string): Promise<ApplicationDto | null> {
    const { rows } = await client.query(`SELECT ${APPLICATION_PROJECTION} FROM applications WHERE id = $1`, [id]);
    return (rows[0] as ApplicationDto) || null;
}

export async function fetchApplicationsList(client: PoolClient, user: { id: string, role: string }, filters: any) {
    const vals: any[] = [];
    let idx = 1;
    let whereClauses: string[] = [];

    // Enforce basic RLS
    if (user.role === 'AGENT') {
        whereClauses.push(`agent_id = $${idx++}`);
        vals.push(user.id);
    } else if (filters.agentId) {
        whereClauses.push(`agent_id = $${idx++}`);
        vals.push(filters.agentId);
    }

    if (filters.status) {
        whereClauses.push(`status = $${idx++}`);
        vals.push(filters.status);
    }

    if (filters.product_type) {
        whereClauses.push(`product_type = $${idx++}`);
        vals.push(filters.product_type);
    }
    
    // Explicit queue mapping logic for deep-linked Action Strips
    if (filters.queue === 'underwriting') {
        whereClauses.push(`referred_to_underwriting = true`);
    } else if (filters.queue === 'postdated') {
        whereClauses.push(`payment_timing = 'POST_DATED'`);
    }

    const whereString = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;
    
    const { rows } = await client.query(
        `SELECT ${APPLICATION_PROJECTION} FROM applications ${whereString} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx++}`, 
        [...vals, filters.pageSize, offset]
    );

    const { rows: countRows } = await client.query(
        `SELECT COUNT(*)::int as total FROM applications ${whereString}`, 
        vals
    );

    return { items: rows, total: countRows[0].total };
}
