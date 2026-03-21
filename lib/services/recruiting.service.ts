import { AppUser } from '../db/with-db-session';
import { insertCandidate, listCandidates, getCandidateById, updateCandidate } from '../repositories/recruiting.repo';
import { ConvertToAgentDTO, PublicRecruitingApplicationDTO, UpdateRecruitingCandidateDTO } from '../validators/recruiting';
import { db } from '@vercel/postgres';
import { writeAuditLog } from '../audit/write-audit-log';
import bcrypt from 'bcrypt';

export async function ingestPublicApplication(dto: PublicRecruitingApplicationDTO) {
    const candidate = await insertCandidate(dto);
    return candidate;
}

export async function fetchCandidates(user: AppUser, page: number = 1, pageSize: number = 20) {
    const offset = (page - 1) * pageSize;
    return await listCandidates(user, offset, pageSize);
}

export async function updateCandidateDetails(user: AppUser, id: string, dto: UpdateRecruitingCandidateDTO) {
    const oldCandidate = await getCandidateById(user, id);
    if (!oldCandidate) throw new Error('Candidate not found');
    
    const updated = await updateCandidate(user, id, dto);
    
    await writeAuditLog(user.id, 'RECRUITING_CANDIDATE_UPDATED', 'RECRUITING_CANDIDATE', id, 
        { status: oldCandidate.status, assigned_recruiter_id: oldCandidate.assigned_recruiter_id },
        { status: updated.status, assigned_recruiter_id: updated.assigned_recruiter_id },
        'UI_ADMIN'
    );
    
    return updated;
}

export async function convertCandidateToAgent(user: AppUser, id: string, dto: ConvertToAgentDTO) {
    const client = await db.connect();
    try {
        await client.query('BEGIN');
        
        // Ensure candidate exists & is not already converted
        const { rows: candidateRows } = await client.query('SELECT * FROM recruiting_candidates WHERE id = $1 FOR UPDATE', [id]);
        const candidate = candidateRows[0];
        
        if (!candidate) throw new Error('Candidate not found');
        if (candidate.status === 'CONVERTED_TO_AGENT') throw new Error('Candidate is already converted');
        
        // Ingest the explicit manual password defined by the Admin natively smoothly smoothly completely purely carefully flexibly safely logically safely effectively
        const defaultHash = await bcrypt.hash(dto.initial_password, 10);
        
        // Insert User
        const { rows: userRows } = await client.query(`
            INSERT INTO users (role, first_name, last_name, email, npn_number, manager_id, password_hash)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id
        `, [
            dto.role, candidate.first_name, candidate.last_name, candidate.email, candidate.npn_number || null, dto.manager_id || null, defaultHash
        ]);
        
        const newUserId = userRows[0].id;
        
        // Update Candidate Status & converted_user_id
        await client.query(`
            UPDATE recruiting_candidates
            SET status = 'CONVERTED_TO_AGENT', converted_user_id = $1, updated_at = NOW()
            WHERE id = $2
        `, [newUserId, id]);
        
        await writeAuditLog(client, user.id, 'AGENT_CONVERTED', 'RECRUITING_CANDIDATE', id, null, { new_user_id: newUserId }, 'UI_ADMIN');
        
        // Activity Log natively
        await client.query(`
            INSERT INTO activities (user_id, entity_type, entity_id, activity_type, description)
            VALUES ($1, 'RECRUITING_CANDIDATE', $2, 'CONVERSION_COMPLETED', 'Candidate successfully mapped and converted into live User.')
        `, [user.id, id]);
        
        await client.query('COMMIT');
        return { success: true, new_user_id: newUserId };
        
    } catch (e: any) {
        await client.query('ROLLBACK');
        throw new Error(`Conversion failed cleanly accurately implicitly securely: ${e.message}`);
    } finally {
        client.release();
    }
}
