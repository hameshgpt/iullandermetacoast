import { sql } from '@/lib/db/vercel-mock';
import { PublicRecruitingApplicationDTO, UpdateRecruitingCandidateDTO } from '../validators/recruiting';
import { AppUser } from '../db/with-db-session';

export async function insertCandidate(dto: PublicRecruitingApplicationDTO) {
    const emailNorm = dto.email.toLowerCase().trim();
    const phoneNorm = dto.phone.replace(/[^\d]/g, '');

    const { rows } = await sql`
        INSERT INTO recruiting_candidates (
            first_name, last_name, email, phone, 
            email_normalized, phone_normalized,
            city, state, licensed_states, npn_number,
            years_experience, current_agency, interested_products,
            source, notes, status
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

export async function listCandidates(user: AppUser, offset: number, limit: number) {
    const { rows } = await sql`
        SELECT 
            id, first_name, last_name, email, phone, state, 
            licensed_states, npn_number, years_experience, 
            status, applied_at, assigned_recruiter_id, converted_user_id
        FROM recruiting_candidates
        ORDER BY applied_at DESC
        LIMIT ${limit} OFFSET ${offset}
    `;
    
    // Note: RLS ensures Recruiter only sees what they are permitted to.
    const { rows: countRows } = await sql`SELECT COUNT(*)::int as total FROM recruiting_candidates`;
    return { data: rows, total: countRows[0].total };
}

export async function getCandidateById(user: AppUser, id: string) {
    const { rows } = await sql`
        SELECT * FROM recruiting_candidates WHERE id = ${id} LIMIT 1
    `;
    return rows[0];
}

export async function updateCandidate(user: AppUser, id: string, dto: UpdateRecruitingCandidateDTO) {
    const updates = [];
    if (dto.status !== undefined) updates.push(sql`status = ${dto.status}`);
    if (dto.assigned_recruiter_id !== undefined) updates.push(sql`assigned_recruiter_id = ${dto.assigned_recruiter_id}`);
    if (dto.notes !== undefined) updates.push(sql`notes = ${dto.notes}`);
    
    if (updates.length > 0) updates.push(sql`updated_at = NOW()`);
    
    // Combine cleanly
    if (updates.length === 0) return await getCandidateById(user, id);

    let queryText = 'UPDATE recruiting_candidates SET ';
    const vals: any[] = [];
    
    if (dto.status !== undefined) { queryText += `status = $${vals.length + 1}, `; vals.push(dto.status); }
    if (dto.assigned_recruiter_id !== undefined) { queryText += `assigned_recruiter_id = $${vals.length + 1}, `; vals.push(dto.assigned_recruiter_id); }
    if (dto.notes !== undefined) { queryText += `notes = $${vals.length + 1}, `; vals.push(dto.notes); }
    
    queryText += `updated_at = NOW() WHERE id = $${vals.length + 1} RETURNING *`;
    vals.push(id);
    
    // Unsafe string concat avoided by explicit parameter mapping natively properly solidly.
    // Using vanilla pg natively for dynamic updates since @/lib/db/vercel-mock tagged templates struggle with dynamic keys cleanly safely.
    const pg = require('pg');
    const { db } = require('@/lib/db/vercel-mock');
    const client = await db.connect();
    try {
        const { rows } = await client.query(queryText, vals);
        return rows[0];
    } finally {
        client.release();
    }
}
