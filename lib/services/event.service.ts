import { pool as db, pool } from '@/lib/db/pool';

// 1. Strict Event Enum
export type SystemEventType = 
    | 'USER_CREATED'
    | 'USER_DISABLED'
    | 'USER_REACTIVATED'
    | 'USER_ROLE_CHANGED'
    | 'CANDIDATE_CREATED'
    | 'CANDIDATE_ASSIGNED'
    | 'CANDIDATE_CLAIMED'
    | 'CANDIDATE_STAGE_CHANGED'
    | 'CANDIDATE_MARKED_CONTACTED'
    | 'CANDIDATE_OVERDUE'
    | 'SLA_BREACHED'
    | 'SLA_RESOLVED'
    | 'CLIENT_CREATED'
    | 'POLICY_CREATED'
    | 'POLICY_UPDATED'
    | 'ADMIN_OVERRIDE'
    | 'ACHIEVEMENT_UNLOCKED'
    | 'SYSTEM_AUTOMATION'
    | 'COMMISSION_STATUS_CHANGED'
    | 'MANAGER_REASSIGNED'
    | 'USER_REMOVED_FROM_ORG'
    | 'USER_SESSIONS_REVOKED'
    | 'USER_PASSWORD_RESET_TRIGGERED'
    | 'USER_EMAIL_ATTACHED'
    | 'USER_BULK_UPGRADED'
    | 'USER_BULK_CREATED'
    | 'INVITE_SENT'
    | 'INVITE_RESENT'
    | 'POLICY_RETENTION_STATUS_CHANGED';

export type EntityType = 'USER' | 'RECRUITING_CANDIDATE' | 'CLIENT' | 'POLICY' | 'AGENT_ACHIEVEMENT' | 'POLICY_COMMISSION' | 'ORGANIZATION';

export interface EmitEventDTO {
    event_type: SystemEventType;
    entity_type: EntityType;
    entity_id: string;
    user_id: string | null; // Nullable if system gen
    payload?: any;
}

/**
 * Emit a structured system event to the event bus.
 */
export async function emitSystemEvent(dto: EmitEventDTO, clientTx?: any) {
    const query = `
        INSERT INTO system_events (event_type, entity_type, entity_id, actor_user_id, payload)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
    `;
    const vals = [dto.event_type, dto.entity_type, dto.entity_id, dto.user_id, dto.payload ? JSON.stringify(dto.payload) : null];
    
    // Support running inside an existing transaction, or standalone
    let resultRow;
    if (clientTx) {
        const { rows } = await clientTx.query(query, vals);
        resultRow = rows[0];
    } else {
        const client = await db.connect();
        try {
            const { rows } = await client.query(query, vals);
            resultRow = rows[0];
        } finally {
            client.release();
        }
    }
    
    // Phase 22: Automation Hook
    try {
        const { handleSystemEvent } = await import('./automation.service');
        await handleSystemEvent(dto);
    } catch (e) {
        console.error('[AutomationService] Hook or Import failed:', e);
    }
    
    return resultRow;
}

/**
 * Fetch timeline for a specific entity.
 */
export async function getEntityTimeline(entity_type: EntityType, entity_id: string) {
    const { rows } = await pool.query(`
        SELECT e.*, u.first_name as actor_first_name, u.last_name as actor_last_name, u.role as actor_role
        FROM system_events e
        LEFT JOIN users u ON e.actor_user_id = u.id
        WHERE e.entity_type = $1 AND e.entity_id = $2
        ORDER BY e.created_at DESC
    `, [entity_type, entity_id]);
    return rows;
}
