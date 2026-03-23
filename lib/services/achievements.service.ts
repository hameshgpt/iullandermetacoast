import { sql } from '@/lib/db/vercel-mock';
import { ACHIEVEMENTS, AchievementDef, AchievementPeriod } from '@/lib/constants/achievements';
import { constructLeaderboardService } from '@/lib/services/leaderboards.service';
import { emitSystemEvent } from '@/lib/services/event.service';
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

    // 1. Calculate the current state aggregations natively
    // Lifetime Written
    const lifetimeRes = await sql`
        SELECT COALESCE(SUM(annual_premium), 0) as total 
        FROM applications 
        WHERE agent_id = ${agentId} AND status IN ('SUBMITTED', 'APPROVED')
    `;
    const lifetimeTotal = Number(lifetimeRes.rows[0]?.total || 0);

    // Current Month Written
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const monthRes = await sql`
        SELECT COALESCE(SUM(annual_premium), 0) as total 
        FROM applications 
        WHERE agent_id = ${agentId} AND status IN ('SUBMITTED', 'APPROVED') 
        AND submission_date >= ${monthStart.toISOString()} AND submission_date <= ${monthEnd.toISOString()}
    `;
    const monthTotal = Number(monthRes.rows[0]?.total || 0);

    // Current Week Written
    const weekStart = startOfWeek(now);
    const weekEnd = endOfWeek(now);
    const weekRes = await sql`
        SELECT COALESCE(SUM(annual_premium), 0) as total 
        FROM applications 
        WHERE agent_id = ${agentId} AND status IN ('SUBMITTED', 'APPROVED') 
        AND submission_date >= ${weekStart.toISOString()} AND submission_date <= ${weekEnd.toISOString()}
    `;
    const weekTotal = Number(weekRes.rows[0]?.total || 0);

    // Current Day Written
    const dayStart = startOfDay(now);
    const dayEnd = endOfDay(now);
    const dayRes = await sql`
        SELECT COALESCE(SUM(annual_premium), 0) as total 
        FROM applications 
        WHERE agent_id = ${agentId} AND status IN ('SUBMITTED', 'APPROVED') 
        AND submission_date >= ${dayStart.toISOString()} AND submission_date <= ${dayEnd.toISOString()}
    `;
    const dayTotal = Number(dayRes.rows[0]?.total || 0);

    // Leaderboard Position (Simulated via leaderboard service dynamically)
    // We only care if they are #1 for the month
    const leaderboardData = await constructLeaderboardService({ id: 'sys-cron', role: 'ADMIN' } as any, { 
        mode: 'written', period: 'month', dateFrom: monthStart.toISOString(), dateTo: monthEnd.toISOString(), limit: 1 
    });
    const isNumberOne = leaderboardData.rankings.length > 0 && leaderboardData.rankings[0].agent_id === agentId;

    // Helper to generate period_key
    const getPeriodKey = (period: AchievementPeriod) => {
        if (period === 'LIFETIME') return 'LIFETIME';
        if (period === 'MONTH') return `MONTH-${format(now, 'yyyy-MM')}`;
        if (period === 'WEEK') return `WEEK-${format(now, 'yyyy-II')}`; // II is ISO week
        if (period === 'DAY') return `DAY-${format(now, 'yyyy-MM-dd')}`;
        return 'UNKNOWN';
    };

    // 2. Evaluate Constants
    for (const def of ACHIEVEMENTS) {
        let achieved = false;
        let evaluatedValue = 0;
        
        if (def.type === 'CAREER_WRITTEN') {
            achieved = lifetimeTotal >= def.threshold;
            evaluatedValue = lifetimeTotal;
        } else if (def.type === 'PERIOD_WRITTEN') {
            if (def.period === 'MONTH') { achieved = monthTotal >= def.threshold; evaluatedValue = monthTotal; }
            if (def.period === 'WEEK') { achieved = weekTotal >= def.threshold; evaluatedValue = weekTotal; }
            if (def.period === 'DAY') { achieved = dayTotal >= def.threshold; evaluatedValue = dayTotal; }
        } else if (def.type === 'LEADERBOARD') {
            if (def.period === 'MONTH') { achieved = isNumberOne; evaluatedValue = 1; }
        }

        if (achieved) {
            const pk = getPeriodKey(def.period);
            // Attempt to insert. UPSERT logic ignores constraints dynamically preserving idempotency natively
            const insertRes = await sql`
                INSERT INTO agent_achievements (agent_id, achievement_id, period_key, threshold_value)
                VALUES (${agentId}, ${def.id}, ${pk}, ${evaluatedValue})
                ON CONFLICT (agent_id, achievement_id, period_key) DO NOTHING
                RETURNING *
            `;
            if (insertRes.rowCount && insertRes.rowCount > 0) {
                const row = insertRes.rows[0] as UnlockedAchievement;
                Unlocked.push(row);

                // Emit ACHIEVEMENT_UNLOCKED system event (fire-and-forget)
                emitSystemEvent({
                    event_type: 'ACHIEVEMENT_UNLOCKED',
                    entity_type: 'AGENT_ACHIEVEMENT',
                    entity_id: row.id,
                    actor_user_id: agentId,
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
                }).catch(err => console.error(`[Achievements] Event emission failed for ${def.id}:`, err));
            }
        }
    }

    return Unlocked;
}

export async function fetchPendingPersonalCelebrations(agentId: string) {
    const res = await sql`
        SELECT a.*, b.first_name, b.last_name FROM agent_achievements a
        LEFT JOIN users b ON a.agent_id = b.id
        WHERE a.agent_id = ${agentId} AND a.is_viewed = false
        ORDER BY a.created_at ASC
    `;
    return res.rows;
}

export async function markCelebrationsViewed(ids: string[], agentId: string) {
    if(ids.length === 0) return;
    await sql`
        UPDATE agent_achievements 
        SET is_viewed = true 
        WHERE agent_id = ${agentId} AND id = ANY(${ids}::uuid[])
    `;
}

export async function fetchPublicLiveWins(limit: number = 20) {
    const res = await sql`
        SELECT a.*, u.first_name, u.last_name 
        FROM agent_achievements a
        JOIN users u ON a.agent_id = u.id
        ORDER BY a.created_at DESC
        LIMIT ${limit}
    `;
    
    // We optionally mark them as broadcasted via a separate system job, 
    // but the feed just shows recent historical wins publicly gracefully.
    return res.rows.map(r => ({
        ...r,
        agent_name: `${r.first_name} ${r.last_name}`
    }));
}
