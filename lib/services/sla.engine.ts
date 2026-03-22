import { Pool } from 'pg';
import { emitSystemEvent, SystemEventType } from './event.service';

/**
 * Valid SLA Configs based on stringent Phase 22 Business Logic
 */
const SLA_THRESHOLDS_HOURS: Record<string, { WARNING: number, MANAGER: number, ADMIN: number }> = {
    'NEW': { WARNING: 24, MANAGER: 48, ADMIN: 72 },
    'QUALIFIED': { WARNING: 48, MANAGER: 72, ADMIN: 96 },
    'AWAITING_LICENSING': { WARNING: 168, MANAGER: 240, ADMIN: 336 }, // 7d, 10d, 14d
};

export type EscalationLevel = 'NONE' | 'MANAGER' | 'ADMIN';
export type SlaStatus = 'HEALTHY' | 'WARNING' | 'BREACHED';

/**
 * Core stateless function to calculate SLA condition natively
 */
export function calculateSlaCondition(
    stage: string, 
    stageChangedAt: Date | string | null
): { status: SlaStatus, escalation: EscalationLevel, hoursInStage: number } {
    if (!stageChangedAt) return { status: 'HEALTHY', escalation: 'NONE', hoursInStage: 0 };
    
    const thresholds = SLA_THRESHOLDS_HOURS[stage];
    // If no SLA for stage, it's always healthy naturally.
    if (!thresholds) return { status: 'HEALTHY', escalation: 'NONE', hoursInStage: 0 };

    const changedDate = new Date(stageChangedAt);
    const now = new Date();
    const hoursInStage = (now.getTime() - changedDate.getTime()) / (1000 * 60 * 60);

    if (hoursInStage >= thresholds.ADMIN) {
        return { status: 'BREACHED', escalation: 'ADMIN', hoursInStage };
    }
    if (hoursInStage >= thresholds.MANAGER) {
        return { status: 'BREACHED', escalation: 'MANAGER', hoursInStage };
    }
    if (hoursInStage >= thresholds.WARNING) {
        return { status: 'WARNING', escalation: 'NONE', hoursInStage };
    }
    
    return { status: 'HEALTHY', escalation: 'NONE', hoursInStage };
}

import { db } from '../db/vercel-mock';

/**
 * Runs a full DB sweep for strict CRON evaluation.
 * Mutates records that have crossed thresholds and logs events seamlessly.
 */
export async function runGlobalSlaSweep() {
    const client = await db.connect();
    try {
        const activeCandidatesResult = await client.query(`
            SELECT id, stage, stage_changed_at, owner_user_id, escalation_level, sla_status, is_locked 
            FROM recruiting_candidates 
            WHERE stage NOT IN ('REJECTED', 'HIRED')
        `);

    let breachedCount = 0;

    for (const record of activeCandidatesResult.rows) {
        const evaluation = calculateSlaCondition(record.stage, record.stage_changed_at);
        
        // Did it worsen?
        if (
            evaluation.status !== record.sla_status || 
            evaluation.escalation !== record.escalation_level
        ) {
            const isBreach = evaluation.status === 'BREACHED';
            // Only lock if breached
            await client.query(`
                UPDATE recruiting_candidates 
                SET sla_status = $1, escalation_level = $2, is_locked = CASE WHEN $3::boolean THEN TRUE ELSE is_locked END
                WHERE id = $4
            `, [evaluation.status, evaluation.escalation, isBreach, record.id]);

            breachedCount++;

            // Emit Notifications + Events
            if (isBreach && record.sla_status !== 'BREACHED') {
                 await emitSystemEvent({
                     event_type: 'SLA_BREACHED',
                     entity_type: 'RECRUITING_CANDIDATE',
                     entity_id: record.id,
                     actor_user_id: null,
                     payload: { from_status: record.sla_status, to_status: evaluation.status, escalation: evaluation.escalation, hours: evaluation.hoursInStage }
                 }, client);
                 
                 // If there's an owner, send an explicit notification
                 if (record.owner_user_id) {
                     await client.query(`
                        INSERT INTO system_notifications (user_id, type, title, message)
                        VALUES ($1, 'SLA_BREACH', 'Action Required: SLA Breached', $2)
                     `, [record.owner_user_id, `Candidate is overdue in ${record.stage} stage.`]);
                 }
            }
        }
    }
    return { evaluated: activeCandidatesResult.rows.length, mutated: breachedCount };
    } finally {
        client.release();
    }
}
