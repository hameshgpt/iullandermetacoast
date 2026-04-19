import { pool } from '@/lib/db/pool';
import { ACHIEVEMENTS, AchievementDef, AchievementPeriod } from '@/lib/constants/achievements';
import { constructLeaderboardService } from '@/lib/services/leaderboards.service';
import { emitSystemEvent } from '@/lib/services/event.service';
import { dispatchNotification } from '@/lib/services/notifications.service';
import { buildEligibleAgentClause } from '@/lib/repositories/common.sql';
import { startOfMonth, startOfWeek, startOfDay, endOfMonth, endOfWeek, endOfDay, format } from 'date-fns';

export interface UnlockedAchievement {
    id: string;
    agent_id: string;
    achievement_id: string;
    period_key: string;
    threshold_value: number;
    is_viewed: boolean;
    is_broadcasted: boolean;
    created_at: string;
}

export async function checkAndUnlockAchievements(agentId: string) {
    if (!agentId || agentId.startsWith('sys-')) return []; // Exclude system bot actors natively

    const Unlocked: UnlockedAchievement[] = [];
    const now = new Date();

    const client = await pool.connect();
    try {
        // --- 1. Written Premium Calculation Engine (Raw Production) ---
        // Lifetime Written
        const { rows: ltWrObj } = await client.query(`
            SELECT COALESCE(SUM(annual_premium), 0) as total 
            FROM applications a
            WHERE a.agent_id = $1 AND ${buildEligibleAgentClause('a')} AND a.status IN ('SUBMITTED', 'APPROVED')
        `, [agentId]);
        const lifetimeWritten = Number(ltWrObj[0]?.total || 0);

        // Current Month Written
        const monthStart = startOfMonth(now);
        const monthEnd = endOfMonth(now);
        const { rows: moWrObj } = await client.query(`
            SELECT COALESCE(SUM(annual_premium), 0) as total 
            FROM applications a
            WHERE a.agent_id = $1 AND ${buildEligibleAgentClause('a')} AND a.status IN ('SUBMITTED', 'APPROVED') 
            AND a.submission_date >= $2 AND a.submission_date <= $3
        `, [agentId, monthStart.toISOString(), monthEnd.toISOString()]);
        const monthWritten = Number(moWrObj[0]?.total || 0);

        // Current Week Written
        const weekStart = startOfWeek(now);
        const weekEnd = endOfWeek(now);
        const { rows: wkWrObj } = await client.query(`
            SELECT COALESCE(SUM(annual_premium), 0) as total 
            FROM applications a
            WHERE a.agent_id = $1 AND ${buildEligibleAgentClause('a')} AND a.status IN ('SUBMITTED', 'APPROVED') 
            AND a.submission_date >= $2 AND a.submission_date <= $3
        `, [agentId, weekStart.toISOString(), weekEnd.toISOString()]);
        const weekWritten = Number(wkWrObj[0]?.total || 0);

        // Current Day Written
        const dayStart = startOfDay(now);
        const dayEnd = endOfDay(now);
        const { rows: dyWrObj } = await client.query(`
            SELECT COALESCE(SUM(annual_premium), 0) as total 
            FROM applications a
            WHERE a.agent_id = $1 AND ${buildEligibleAgentClause('a')} AND a.status IN ('SUBMITTED', 'APPROVED') 
            AND a.submission_date >= $2 AND a.submission_date <= $3
        `, [agentId, dayStart.toISOString(), dayEnd.toISOString()]);
        const dayWritten = Number(dyWrObj[0]?.total || 0);

        // --- 2. Commission Calculation Engine (Financial Reality) ---
        // Lifetime Commission
        const { rows: ltCmObj } = await client.query(`
            SELECT COALESCE(SUM(pc.agent_commission_amount), 0) as total 
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            WHERE a.agent_id = $1 AND pc.comp_status = 'CALCULATED'
        `, [agentId]);
        const lifetimeComm = Number(ltCmObj[0]?.total || 0);

        // Current Month Commission (utilizing the identical business date hierarchy pattern)
        const { rows: moCmObj } = await client.query(`
            SELECT COALESCE(SUM(pc.agent_commission_amount), 0) as total 
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            WHERE a.agent_id = $1 AND pc.comp_status = 'CALCULATED'
            AND COALESCE(p.effective_date, a.submission_date, pc.created_at) >= $2
            AND COALESCE(p.effective_date, a.submission_date, pc.created_at) <= $3
        `, [agentId, monthStart.toISOString(), monthEnd.toISOString()]);
        const monthComm = Number(moCmObj[0]?.total || 0);

        // --- 3. Leaderboard Simulation Mappings ---
        const writtenLeaderboard = await constructLeaderboardService({ id: 'sys-cron', role: 'ADMIN' } as any, { 
            mode: 'written', period: 'month', dateFrom: monthStart.toISOString(), dateTo: monthEnd.toISOString(), limit: 1 
        });
        const commLeaderboard = await constructLeaderboardService({ id: 'sys-cron', role: 'ADMIN' } as any, { 
            mode: 'commission', period: 'month', dateFrom: monthStart.toISOString(), dateTo: monthEnd.toISOString(), limit: 1 
        });

        const isWrittenNumberOne = writtenLeaderboard.rankings.length > 0 && writtenLeaderboard.rankings[0].agent_id === agentId;
        const isCommNumberOne = commLeaderboard.rankings.length > 0 && commLeaderboard.rankings[0].agent_id === agentId;

        // --- Helper to generation idempotency constraints ---
        const getPeriodKey = (period: AchievementPeriod) => {
            if (period === 'LIFETIME') return 'LIFETIME';
            if (period === 'MONTH') return `MONTH-${format(now, 'yyyy-MM')}`;
            if (period === 'WEEK') return `WEEK-${format(now, 'yyyy-II')}`;
            if (period === 'DAY') return `DAY-${format(now, 'yyyy-MM-dd')}`;
            return 'UNKNOWN';
        };

        // --- 4. Evaluate Core Constants ---
        for (const def of ACHIEVEMENTS) {
            let achieved = false;
            let evaluatedValue = 0;
            
            // Core Logic Spline:
            if (def.type === 'CAREER_WRITTEN') { achieved = lifetimeWritten >= def.threshold; evaluatedValue = lifetimeWritten; }
            else if (def.type === 'PERIOD_WRITTEN') {
                if (def.period === 'MONTH') { achieved = monthWritten >= def.threshold; evaluatedValue = monthWritten; }
                if (def.period === 'WEEK') { achieved = weekWritten >= def.threshold; evaluatedValue = weekWritten; }
                if (def.period === 'DAY') { achieved = dayWritten >= def.threshold; evaluatedValue = dayWritten; }
            }
            else if (def.type === 'CAREER_COMMISSION') { achieved = lifetimeComm >= def.threshold; evaluatedValue = lifetimeComm; }
            else if (def.type === 'PERIOD_COMMISSION') {
                if (def.period === 'MONTH') { achieved = monthComm >= def.threshold; evaluatedValue = monthComm; }
            }
            else if (def.type === 'LEADERBOARD_WRITTEN') { if (def.period === 'MONTH') { achieved = isWrittenNumberOne; evaluatedValue = 1; } }
            else if (def.type === 'LEADERBOARD_COMMISSION') { if (def.period === 'MONTH') { achieved = isCommNumberOne; evaluatedValue = 1; } }

            // Execution Frame:
            if (achieved) {
                const pk = getPeriodKey(def.period);
                const insertRes = await client.query(`
                    INSERT INTO agent_achievements (agent_id, achievement_id, period_key, threshold_value)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (agent_id, achievement_id, period_key) DO NOTHING
                    RETURNING *
                `, [agentId, def.id, pk, evaluatedValue]);
                
                if (insertRes.rowCount && insertRes.rowCount > 0) {
                    const row = insertRes.rows[0] as UnlockedAchievement;
                    Unlocked.push(row);

                    // Emit ACHIEVEMENT_UNLOCKED system event (fire-and-forget)
                    emitSystemEvent({
                        event_type: 'ACHIEVEMENT_UNLOCKED',
                        entity_type: 'AGENT_ACHIEVEMENT',
                        entity_id: row.id,
                        user_id: agentId,
                        payload: {
                            achievement_id: def.id,
                            achievement_name: def.name,
                            achievement_description: def.description,
                            threshold: def.threshold,
                            actual_value: evaluatedValue,
                            period: def.period,
                            period_key: pk,
                            intensity: def.intensity,
                            is_public: def.isPublic
                        }
                    });

                    // Synchronous operational distribution pipe
                    await dispatchNotification(client, {
                        user_id: agentId,
                        category: 'MOTIVATIONAL',
                        signal: 'ACHIEVEMENT_UNLOCKED',
                        title: `Achievement Unlocked: ${def.name}`,
                        message: def.description,
                        link_target: `/agent/achievements`,
                        idempotency_key: `ACHIEVEMENT:${def.id}:${agentId}:${pk}`
                    }).catch(err => console.error(`[Achievements] Event emission failed for ${def.id}:`, err));
                }
            }
        }
    } finally {
        client.release();
    }

    return Unlocked;
}

export async function fetchPendingPersonalCelebrations(agentId: string) {
    const client = await pool.connect();
    try {
        const { rows } = await client.query(`
            SELECT a.*, b.first_name, b.last_name FROM agent_achievements a
            LEFT JOIN users b ON a.agent_id = b.id
            WHERE a.agent_id = $1 AND a.is_viewed = false
            ORDER BY a.created_at ASC
        `, [agentId]);
        return rows;
    } finally {
        client.release();
    }
}

export async function markCelebrationsViewed(ids: string[], agentId: string) {
    if(ids.length === 0) return;
    const client = await pool.connect();
    try {
        await client.query(`
            UPDATE agent_achievements 
            SET is_viewed = true 
            WHERE agent_id = $1 AND id = ANY($2::uuid[])
        `, [agentId, ids]);
    } finally {
        client.release();
    }
}

export async function fetchPublicLiveWins(limit: number = 20) {
    const client = await pool.connect();
    try {
        const { rows } = await client.query(`
            SELECT a.*, u.first_name, u.last_name 
            FROM agent_achievements a
            JOIN users u ON a.agent_id = u.id
            ORDER BY a.created_at DESC
            LIMIT $1
        `, [limit]);
        
        return rows.map(r => ({
            ...r,
            agent_name: `${r.first_name} ${r.last_name}`
        }));
    } finally {
        client.release();
    }
}
