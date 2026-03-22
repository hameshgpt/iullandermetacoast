import { sql, db } from '@/lib/db/vercel-mock';
import { PublicRecruitingApplicationDTO, UpdateRecruitingCandidateDTO } from '../validators/recruiting';
import { AppUser } from '../db/with-db-session';
import { calculateSlaCondition } from '../services/sla.engine';

export async function insertCandidate(dto: PublicRecruitingApplicationDTO) {
    const emailNorm = dto.email.toLowerCase().trim();
    const phoneNorm = dto.phone.replace(/[^\d]/g, '');

    const { rows } = await sql`
        INSERT INTO recruiting_candidates (
            first_name, last_name, email, phone, 
            email_normalized, phone_normalized,
            city, state, licensed_states, npn_number,
            years_experience, current_agency, interested_products,
            source, notes, stage
        ) VALUES (
            ${dto.first_name}, ${dto.last_name}, ${dto.email}, ${dto.phone},
            ${emailNorm}, ${phoneNorm},
            ${dto.city || null}, ${dto.state || null}, ${dto.licensed_states || null}, ${dto.npn_number || null},
            ${dto.years_experience || null}, ${dto.current_agency || null}, ${dto.interested_products || null},
            ${dto.source}, ${dto.notes || null}, 'NEW'
        ) RETURNING *
    `;
    return rows[0];
}

export async function listCandidates(user: AppUser, offset: number, limit: number, stage?: string) {
    let queryText = `
        SELECT 
            id, first_name, last_name, email, phone, state, 
            licensed_states, npn_number, years_experience, 
            stage, applied_at, assigned_recruiter_id, converted_user_id, last_contacted_at
        FROM recruiting_candidates
    `;
    let countQueryText = `SELECT COUNT(*)::int as total FROM recruiting_candidates`;
    const vals: any[] = [];
    const countVals: any[] = [];
    
    if (stage) {
        queryText += ` WHERE stage = $1`;
        countQueryText += ` WHERE stage = $1`;
        vals.push(stage);
        countVals.push(stage);
    }
    
    queryText += ` ORDER BY applied_at DESC LIMIT $${vals.length + 1} OFFSET $${vals.length + 2}`;
    vals.push(limit, offset);

    const client = await db.connect();
    try {
        const { rows } = await client.query(queryText, vals);
        const { rows: countRows } = await client.query(countQueryText, countVals);
        return { data: rows, total: countRows[0].total };
    } finally {
        client.release();
    }
}

export async function getCandidateById(user: AppUser, id: string) {
    const { rows } = await sql`
        SELECT c.*, u.first_name as recruiter_first_name, u.last_name as recruiter_last_name
        FROM recruiting_candidates c
        LEFT JOIN users u ON c.assigned_recruiter_id = u.id
        WHERE c.id = ${id} LIMIT 1
    `;
    const candidate = rows[0];
    if (!candidate) return null;

    // Phase 22: Inline Hybrid SLA Re-check
    try {
        const evaluation = calculateSlaCondition(candidate.stage, candidate.stage_changed_at);
        
        if (evaluation.status !== candidate.sla_status || evaluation.escalation !== candidate.escalation_level) {
            const isBreach = evaluation.status === 'BREACHED';
            // Fire and forget update to keep read fast, or await securely. We'll await for safety.
            await sql`
                UPDATE recruiting_candidates 
                SET sla_status = ${evaluation.status}, escalation_level = ${evaluation.escalation}, is_locked = CASE WHEN ${isBreach ? true : false} THEN TRUE ELSE is_locked END
                WHERE id = ${id}
            `;
            candidate.sla_status = evaluation.status;
            candidate.escalation_level = evaluation.escalation;
            candidate.is_locked = isBreach ? true : candidate.is_locked;
        }
    } catch (err) {
        console.error('[SLA Engine] Inline update failed on read:', err);
    }

    return candidate;
}

export async function updateCandidate(user: AppUser, id: string, dto: UpdateRecruitingCandidateDTO) {
    const updates = [];
    if (dto.stage !== undefined) updates.push(sql`stage = ${dto.stage}`);
    if (dto.assigned_recruiter_id !== undefined) updates.push(sql`assigned_recruiter_id = ${dto.assigned_recruiter_id}`);
    if (dto.last_contacted_at !== undefined) updates.push(sql`last_contacted_at = ${dto.last_contacted_at}`);
    if (dto.notes !== undefined) updates.push(sql`notes = ${dto.notes}`);
    
    if (updates.length > 0) updates.push(sql`updated_at = NOW()`);
    
    // Combine cleanly
    if (updates.length === 0) return await getCandidateById(user, id);

    let queryText = 'UPDATE recruiting_candidates SET ';
    const vals: any[] = [];
    
    if (dto.stage !== undefined) { 
        queryText += `stage = $${vals.length + 1}, stage_changed_at = NOW(), `; 
        vals.push(dto.stage); 
    }
    if (dto.assigned_recruiter_id !== undefined) { 
        // Sync assigned_recruiter_id and owner_user_id simultaneously natively
        queryText += `assigned_recruiter_id = $${vals.length + 1}, owner_user_id = $${vals.length + 2}, `; 
        vals.push(dto.assigned_recruiter_id, dto.assigned_recruiter_id); 
    }
    if (dto.last_contacted_at !== undefined) { queryText += `last_contacted_at = $${vals.length + 1}, `; vals.push(dto.last_contacted_at); }
    if (dto.notes !== undefined) { queryText += `notes = $${vals.length + 1}, `; vals.push(dto.notes); }
    
    // Always track who touched it last and when, specifically globally deeply.
    queryText += `last_action_by_user_id = $${vals.length + 1}, last_action_at = NOW(), updated_at = NOW() WHERE id = $${vals.length + 2} RETURNING *`;
    vals.push(user.id, id);
    
    // Unsafe string concat avoided by explicit parameter mapping natively properly solidly.
    // Using vanilla pg natively for dynamic updates since @/lib/db/vercel-mock tagged templates struggle with dynamic keys cleanly safely.
    const client = await db.connect();
    try {
        const { rows } = await client.query(queryText, vals);
        return rows[0];
    } finally {
        client.release();
    }
}
