import { pool } from '@/lib/db/pool';
import { startOfMonth, startOfWeek, startOfDay, endOfMonth, endOfWeek, endOfDay, format } from 'date-fns';
import { buildEligibleAgentClause } from '@/lib/repositories/common.sql';

export type RecordType = 
    | 'LARGE_SINGLE_PREMIUM'
    | 'HIGHEST_PREMIUM_DAY'
    | 'HIGHEST_PREMIUM_WEEK'
    | 'HIGHEST_PREMIUM_MONTH'
    | 'MOST_DEALS_DAY'
    | 'MOST_DEALS_WEEK'
    | 'MOST_DEALS_MONTH';

export const RECORD_LABELS: Record<RecordType, string> = {
    'LARGE_SINGLE_PREMIUM': 'Largest Single Premium',
    'HIGHEST_PREMIUM_DAY': 'Highest Premium in a Day',
    'HIGHEST_PREMIUM_WEEK': 'Highest Premium in a Week',
    'HIGHEST_PREMIUM_MONTH': 'Highest Premium in a Month',
    'MOST_DEALS_DAY': 'Most Deals in a Day',
    'MOST_DEALS_WEEK': 'Most Deals in a Week',
    'MOST_DEALS_MONTH': 'Most Deals in a Month'
};

export async function checkAndUnlockRecords(agentId: string) {
    if (!agentId || agentId.startsWith('sys-')) return;
    
    const now = new Date();

    // 1. Calculate current agent's aggregates
    // Single Largest
    const singleMaxRes = await pool.query(`
        SELECT MAX(annual_premium) as max_val 
        FROM applications 
        WHERE agent_id = $1 AND ${buildEligibleAgentClause('applications')} AND status IN ('SUBMITTED', 'APPROVED')
    `, [agentId]);
    const singleMax = Number(singleMaxRes.rows[0]?.max_val || 0);

    // Current Month
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const monthRes = await pool.query(`
        SELECT COALESCE(SUM(annual_premium), 0) as total_prem, COUNT(id) as total_deals
        FROM applications 
        WHERE agent_id = $1 AND ${buildEligibleAgentClause('applications')} AND status IN ('SUBMITTED', 'APPROVED') 
        AND submission_date >= $2 AND submission_date <= $3
    `, [agentId, monthStart.toISOString(), monthEnd.toISOString()]);
    const monthPrem = Number(monthRes.rows[0]?.total_prem || 0);
    const monthDeals = Number(monthRes.rows[0]?.total_deals || 0);

    // Current Week
    const weekStart = startOfWeek(now);
    const weekEnd = endOfWeek(now);
    const weekRes = await pool.query(`
        SELECT COALESCE(SUM(annual_premium), 0) as total_prem, COUNT(id) as total_deals
        FROM applications 
        WHERE agent_id = $1 AND ${buildEligibleAgentClause('applications')} AND status IN ('SUBMITTED', 'APPROVED') 
        AND submission_date >= $2 AND submission_date <= $3
    `, [agentId, weekStart.toISOString(), weekEnd.toISOString()]);
    const weekPrem = Number(weekRes.rows[0]?.total_prem || 0);
    const weekDeals = Number(weekRes.rows[0]?.total_deals || 0);

    // Current Day
    const dayStart = startOfDay(now);
    const dayEnd = endOfDay(now);
    const dayRes = await pool.query(`
        SELECT COALESCE(SUM(annual_premium), 0) as total_prem, COUNT(id) as total_deals
        FROM applications 
        WHERE agent_id = $1 AND ${buildEligibleAgentClause('applications')} AND status IN ('SUBMITTED', 'APPROVED') 
        AND submission_date >= $2 AND submission_date <= $3
    `, [agentId, dayStart.toISOString(), dayEnd.toISOString()]);
    const dayPrem = Number(dayRes.rows[0]?.total_prem || 0);
    const dayDeals = Number(dayRes.rows[0]?.total_deals || 0);

    // Compare and Break Logic
    await evaluateRecordBreak(agentId, 'LARGE_SINGLE_PREMIUM', singleMax, null, null);
    
    await evaluateRecordBreak(agentId, 'HIGHEST_PREMIUM_MONTH', monthPrem, monthStart.toISOString(), monthEnd.toISOString());
    await evaluateRecordBreak(agentId, 'MOST_DEALS_MONTH', monthDeals, monthStart.toISOString(), monthEnd.toISOString());
    
    await evaluateRecordBreak(agentId, 'HIGHEST_PREMIUM_WEEK', weekPrem, weekStart.toISOString(), weekEnd.toISOString());
    await evaluateRecordBreak(agentId, 'MOST_DEALS_WEEK', weekDeals, weekStart.toISOString(), weekEnd.toISOString());
    
    await evaluateRecordBreak(agentId, 'HIGHEST_PREMIUM_DAY', dayPrem, dayStart.toISOString(), dayEnd.toISOString());
    await evaluateRecordBreak(agentId, 'MOST_DEALS_DAY', dayDeals, dayStart.toISOString(), dayEnd.toISOString());
}

async function evaluateRecordBreak(
    agentId: string, 
    type: RecordType, 
    currentValue: number, 
    start: string | null, 
    end: string | null
) {
    if (currentValue <= 0) return;

    const existingRes = await pool.query(`SELECT value, agent_id FROM performance_records WHERE record_type = $1`, [type]);
    const existing = existingRes.rows[0];

    // Break condition: record doesn't exist AND currentValue > 0, OR currentValue > existing record
    if (!existing || currentValue > Number(existing.value)) {
        // Record Broken! 
        // 1. Update the performance_records table globally natively
        if (existing) {
             await pool.query(`
                 UPDATE performance_records 
                 SET agent_id = $1, value = $2, period_start = $3, period_end = $4, achieved_at = now()
                 WHERE record_type = $5
             `, [agentId, currentValue, start, end, type]);
        } else {
             await pool.query(`
                 INSERT INTO performance_records (record_type, agent_id, value, period_start, period_end, achieved_at)
                 VALUES ($1, $2, $3, $4, $5, now())
             `, [type, agentId, currentValue, start, end]);
        }

        // 2. Trigger Celebration locally preserving global uniqueness
        // Instead of hardcoding to a specific achievement_id in constants, 
        // dynamically inject an achievement simulating the record name explicitly
        const periodKey = `RECORD-${Date.now()}`; // Unique explicit break
        const achieveId = `NEW_${type}_RECORD`; 

        await pool.query(`
            INSERT INTO agent_achievements (agent_id, achievement_id, period_key, threshold_value)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT DO NOTHING
        `, [agentId, achieveId, periodKey, currentValue]);
    }
}

export async function fetchAgencyRecords() {
    const res = await pool.query(`
        SELECT r.*, u.first_name, u.last_name 
        FROM performance_records r
        LEFT JOIN users u ON r.agent_id = u.id
    `);
    return res.rows.map(r => ({
        ...r,
        agent_name: r.first_name ? `${r.first_name} ${r.last_name}` : 'Unknown'
    }));
}
