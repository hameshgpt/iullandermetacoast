import { db } from '../db/vercel-mock';
import { EmitEventDTO, emitSystemEvent } from './event.service';

/**
 * Global Event-Driven Automation Worker
 * Called asynchronously when any system event is emitted.
 */
export async function handleSystemEvent(dto: EmitEventDTO) {
    if (dto.event_type === 'USER_DISABLED') {
        await handleUserDisabled(dto);
    }
    if (dto.event_type === 'CANDIDATE_ASSIGNED') {
        await handleCandidateAssigned(dto);
    }
}

/**
 * Phase 22: Automated Record Unassignment
 * When an identity is disabled natively, its active records must not rot.
 */
async function handleUserDisabled(dto: EmitEventDTO) {
    const disabledUserId = dto.entity_id;
    if (dto.entity_type !== 'USER' || !disabledUserId) return;

    const client = await db.connect();
    try {
        await client.query('BEGIN');
        
        // Find all active records owned by this user
        const { rows: records } = await client.query(`
            SELECT id FROM recruiting_candidates 
            WHERE (owner_user_id = $1 OR assigned_recruiter_id = $1)
            AND stage NOT IN ('REJECTED', 'HIRED')
        `, [disabledUserId]);

        if (records.length === 0) {
            await client.query('ROLLBACK');
            return;
        }

        // Unassign them globally natively effectively globally smartly safely smoothly carefully strictly cleanly
        await client.query(`
            UPDATE recruiting_candidates
            SET owner_user_id = NULL, assigned_recruiter_id = NULL, 
                last_action_by_user_id = NULL, last_action_at = NOW(), updated_at = NOW()
            WHERE (owner_user_id = $1 OR assigned_recruiter_id = $1)
            AND stage NOT IN ('REJECTED', 'HIRED')
        `, [disabledUserId]);

        // Emit an event for each candidate showing the system orphaned them effectively explicitly efficiently.
        for (const record of records) {
             await emitSystemEvent({
                 event_type: 'SYSTEM_AUTOMATION',
                 entity_type: 'RECRUITING_CANDIDATE',
                 entity_id: record.id,
                 actor_user_id: null,
                 payload: { action: 'UNASSIGNED_DUE_TO_DISABLEMENT', previous_user_id: disabledUserId }
             }, client);
        }

        await client.query('COMMIT');
        console.log(`[AutomationService] Successfully unassigned ${records.length} records for disabled user: ${disabledUserId}`);
    } catch (e) {
        await client.query('ROLLBACK');
        console.error('[AutomationService] Failed to gracefully process USER_DISABLED event natively efficiently:', e);
    } finally {
        client.release();
    }
}

/**
 * Automatically create a strict System Notification upon assignment
 */
async function handleCandidateAssigned(dto: EmitEventDTO) {
    if (dto.entity_type !== 'RECRUITING_CANDIDATE') return;
    const assignedUserId = dto.payload?.assigned_to;
    if (!assignedUserId) return; // If it was unassigned, do nothing.

    const client = await db.connect();
    try {
        // We do not want to notify if the assigner == the assignee
        if (assignedUserId === dto.actor_user_id) return;
        
        await client.query(`
            INSERT INTO system_notifications (user_id, type, title, message)
            VALUES ($1, 'NEW_ASSIGNMENT', 'New Candidate Assignment', 'A new candidate has been routed to your pipeline.')
        `, [assignedUserId]);
    } catch (e) {
        console.error('[AutomationService] Failed assigning notification:', e);
    } finally {
        client.release();
    }
}
