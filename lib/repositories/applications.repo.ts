import { PoolClient } from 'pg';
import { CreateApplicationInput, UpdateApplicationInput, ApplicationDto } from '../validators/applications';

export async function insertApplication(client: PoolClient, data: CreateApplicationInput & { assigned_agent_id: string }): Promise<ApplicationDto> {
    const { rows } = await client.query(
        `INSERT INTO applications 
         (client_id, agent_id, carrier_id, product_type, annual_premium, payment_timing, scheduled_draft_date, submission_date, state_written, referred_to_underwriting, referred_to_underwriting_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CASE WHEN $10 = true THEN NOW() ELSE NULL END) 
         RETURNING *;`,
        [
          data.client_id, data.assigned_agent_id, data.carrier_id, data.product_type, data.annual_premium, data.payment_timing, 
          data.scheduled_draft_date || null, data.submission_date || null, data.state_written || null,
          data.referred_to_underwriting || false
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
        `UPDATE applications SET ${updates.join(', ')} WHERE id = $1 RETURNING *`, values
    );
    return rows[0] as ApplicationDto;
}

export async function getApplicationById(client: PoolClient, id: string): Promise<ApplicationDto | null> {
    const { rows } = await client.query(`SELECT * FROM applications WHERE id = $1`, [id]);
    return (rows[0] as ApplicationDto) || null;
}
