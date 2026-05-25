import { AppUser } from '../db/with-db-session';
import { insertCandidate, listCandidates, getCandidateById, updateCandidate } from '../repositories/recruiting.repo';
import { ConvertToAgentDTO, PublicRecruitingApplicationDTO, UpdateRecruitingCandidateDTO } from '../validators/recruiting';
import { pool as db } from '../db/pool';
import { writeAuditLog } from '../audit/write-audit-log';
import bcrypt from 'bcryptjs';
import { emitSystemEvent } from './event.service';
import { emitNotification } from './notification.service';
import { sendOnboardingEmail } from './email.service';
import { RecruitingGuard } from './rules.engine';
import { applyDefaultManagerIfNeeded } from './default-manager-resolution.service';

export async function ingestPublicApplication(dto: PublicRecruitingApplicationDTO) {
    const candidate = await insertCandidate(dto);
    
    await emitSystemEvent({
        event_type: 'CANDIDATE_CREATED',
        entity_type: 'RECRUITING_CANDIDATE',
        entity_id: candidate.id,
        user_id: null,
        payload: { source: dto.source }
    });
    
    return candidate;
}

export async function fetchCandidates(user: AppUser, page: number = 1, pageSize: number = 20, stage?: string) {
    const offset = (page - 1) * pageSize;
    return await listCandidates(user, offset, pageSize, stage);
}

export async function updateCandidateDetails(user: AppUser, id: string, dto: UpdateRecruitingCandidateDTO) {
    const oldCandidate = await getCandidateById(user, id);
    if (!oldCandidate) throw new Error('Candidate not found');
    
    // Phase 22: Strict Ownership Guard
    if (oldCandidate.owner_user_id && oldCandidate.owner_user_id !== user.id && user.role !== 'ADMIN') {
        const err: any = new Error('You do not have organizational permission to modify a candidate owned by another recruiter.');
        err.status = 409;
        throw err;
    }

    // Phase 22: SLA Breached Guard — 409 Conflict (business-rule rejection, not a server error)
    if (oldCandidate.sla_status === 'BREACHED' && user.role !== 'ADMIN') {
        if (dto.stage !== undefined && dto.stage !== oldCandidate.stage) {
            const err: any = new Error('Candidate is LOCKED due to SLA Breach. You must explicitly Resolve the SLA or click Mark Contacted before advancing.');
            err.status = 409;
            throw err;
        }
    }
    
    // Hard block invalid stage transitions using the Rules Engine
    if (dto.stage && dto.stage !== oldCandidate.stage) {
        if (!RecruitingGuard.canAdvanceStage(oldCandidate.stage, dto.stage)) {
            throw new Error(`Invalid stage transition requested: Cannot move from ${oldCandidate.stage} to ${dto.stage}.`);
        }
    }
    
    const updated = await updateCandidate(user, id, dto);
    
    // Emit Stage Changed Event
    if (dto.stage && dto.stage !== oldCandidate.stage) {
        await emitSystemEvent({
            event_type: 'CANDIDATE_STAGE_CHANGED',
            entity_type: 'RECRUITING_CANDIDATE',
            entity_id: id,
            user_id: user.id,
            payload: { from: oldCandidate.stage, to: dto.stage }
        });
    }

    // Emit Assigned Event
    if (dto.assigned_recruiter_id && dto.assigned_recruiter_id !== oldCandidate.assigned_recruiter_id) {
        await emitSystemEvent({
            event_type: 'CANDIDATE_ASSIGNED',
            entity_type: 'RECRUITING_CANDIDATE',
            entity_id: id,
            user_id: user.id,
            payload: { assigned_to: dto.assigned_recruiter_id }
        });
    }

    // Emit Contacted Event 
    if (dto.last_contacted_at && dto.last_contacted_at !== oldCandidate.last_contacted_at) {
        await emitSystemEvent({
            event_type: 'CANDIDATE_MARKED_CONTACTED',
            entity_type: 'RECRUITING_CANDIDATE',
            entity_id: id,
            user_id: user.id
        });
    }
    
    // Legacy audit log maintained for now natively explicitly cleanly
    await writeAuditLog(null, user.id, 'RECRUITING_CANDIDATE_UPDATED', 'RECRUITING_CANDIDATE', id, 
        { stage: oldCandidate.stage, assigned_recruiter_id: oldCandidate.assigned_recruiter_id },
        { stage: updated.stage, assigned_recruiter_id: updated.assigned_recruiter_id },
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
        if (candidate.stage === 'ACTIVE') throw new Error('Candidate is already converted');
        
        // Ingest the explicit manual password defined by the Admin natively smoothly smoothly completely purely carefully flexibly safely logically safely effectively
        const defaultHash = await bcrypt.hash(dto.initial_password, 10);
        
        // Insert User
        const { rows: userRows } = await client.query(`
            INSERT INTO users (role, first_name, last_name, email, npn_number, password_hash, organization_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id
        `, [
            dto.role, candidate.first_name, candidate.last_name, candidate.email, candidate.npn_number || null, defaultHash, dto.organization_id
        ]);
        
        const newUserId = userRows[0].id;
        
        // Insert Organization Membership
        const { rows: memRows } = await client.query(`
            INSERT INTO organization_memberships (user_id, organization_id, membership_role, reports_to_user_id, is_primary)
            VALUES ($1, $2, $3, $4, true)
            RETURNING id
        `, [newUserId, dto.organization_id, dto.membership_role, dto.reports_to_user_id || null]);

        // Apply default manager (Admin/House) for Meta Coast internal agents with no explicit manager
        await applyDefaultManagerIfNeeded(
            client as any,
            memRows[0].id,
            newUserId,
            dto.organization_id,
            dto.membership_role,
            dto.reports_to_user_id || null,
            user.id,
            'UI_ADMIN'
        );
        
        await emitNotification({
            user_id: newUserId,
            type: 'ONBOARDING',
            category: 'MOTIVATIONAL',
            signal: 'ACCOUNT_CREATED',
            title: 'Welcome to Meta Coast Financial!',
            message: 'Your account has been successfully provisioned. We are excited to have you on the team.',
            link_target: '/dashboard'
        }, client);

        // Send Email transactionally durable
        const { JobQueueService } = await import('./job-queue.service');
        await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
            type: 'ONBOARDING',
            to: candidate.email,
            subject: 'Welcome to Meta Coast Financial',
            text: `Your account has been provisioned. Your temporary password is: ${dto.initial_password}\nPlease login and change it immediately.`,
            html: `<p>Your account has been provisioned.</p><p>Your temporary password is: <strong>${dto.initial_password}</strong></p><p>Please login and change it immediately.</p>`
        }, `ONBOARDING_EMAIL_${newUserId}`, {}, client);

        // Update Candidate Status & converted_user_id
        await client.query(`
            UPDATE recruiting_candidates
            SET stage = 'ACTIVE', converted_user_id = $1, updated_at = NOW()
            WHERE id = $2
        `, [newUserId, id]);
        
        await writeAuditLog(client as any, user.id, 'AGENT_CONVERTED', 'RECRUITING_CANDIDATE', id, null, { new_user_id: newUserId }, 'UI_ADMIN');
        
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
