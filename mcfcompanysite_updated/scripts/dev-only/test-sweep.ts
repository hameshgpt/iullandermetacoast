import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import { fetchApplicationsList, insertApplication } from './lib/repositories/applications.repo';
import { constructLeaderboardService } from './lib/services/leaderboards.service';
import { checkAndUnlockAchievements } from './lib/services/achievements.service';
import { checkAndUnlockRecords } from './lib/services/records.service';

async function runSweepValidation() {
    console.log('--- STARTING BUG SWEEP VALIDATION ---\n');
    const client = await pool.connect();

    try {
        // --- Setup Test Data ---
        // Create a dummy agent
        const agentIdRes = await client.query(`
            INSERT INTO users (id, email, first_name, last_name, "role") 
            VALUES (gen_random_uuid(), 'test_agent_${Date.now()}@test.com', 'Sweep', 'Agent', 'AGENT') 
            RETURNING id
        `);
        const agentId = agentIdRes.rows[0].id;

        const clientRes = await client.query(`
            INSERT INTO clients (id, first_name, last_name, agent_id)
            VALUES (gen_random_uuid(), 'Test', 'Client', $1) 
            RETURNING id
        `, [agentId]);
        const clientId = clientRes.rows[0].id;

        const carrierRes = await client.query(`
            INSERT INTO carriers (id, name, is_active)
            VALUES (gen_random_uuid(), 'TestCarrier_${Date.now()}', true)
            RETURNING id
        `);
        const carrierId = carrierRes.rows[0].id;

        console.log(`[+] Created Test Agent: ${agentId}`);

        // 1. Applications Filters
        console.log('\n--- 1. Testing Applications Filters ---');
        await insertApplication(client, {
            client_id: clientId, assigned_agent_id: agentId, carrier_id: carrierId,
            product_type: 'IUL', status: 'SUBMITTED', monthly_premium: 100, annual_premium: 1200,
            payment_timing: 'PAID_TODAY'
        } as any);
        await insertApplication(client, {
             client_id: clientId, assigned_agent_id: agentId, carrier_id: carrierId,
             product_type: 'TERM', status: 'SUBMITTED', monthly_premium: 50, annual_premium: 600,
             payment_timing: 'PAID_TODAY'
        } as any);

        const filterAll = await fetchApplicationsList(client, { id: 'sys-admin', role: 'ADMIN' }, { agentId, page: 1, pageSize: 10 });
        console.log(`[*] Total apps for agent: ${filterAll.total}`);
        if(filterAll.total !== 2) throw new Error("Agent filtering failed to return exact matches.");

        const filterIUL = await fetchApplicationsList(client, { id: 'sys-admin', role: 'ADMIN' }, { agentId, product_type: 'IUL', page: 1, pageSize: 10 });
        console.log(`[*] Total IUL apps for agent: ${filterIUL.total}`);
        if(filterIUL.total !== 1) throw new Error("Product filtering failed to isolate correctly.");
        console.log('✅ Applications Filters Pass.\n');

        // 2. Leaderboard Periods
        console.log('--- 2. Testing Leaderboard Periods ---');
        const lbToday = await constructLeaderboardService({ id: 'sys', role: 'ADMIN' } as any, { mode: 'written', period: 'today' } as any);
        const lbMonth = await constructLeaderboardService({ id: 'sys', role: 'ADMIN' } as any, { mode: 'written', period: 'month' } as any);
        console.log(`[*] Today bounds: ${lbToday.filters_applied.dateFrom} to ${lbToday.filters_applied.dateTo}`);
        console.log(`[*] Month bounds: ${lbMonth.filters_applied.dateFrom} to ${lbMonth.filters_applied.dateTo}`);
        if(lbToday.filters_applied.dateFrom === lbMonth.filters_applied.dateFrom) throw new Error("Leaderboard bounds ignored period.");
        
        const customDate = new Date('2025-01-01');
        const lbCustom = await constructLeaderboardService({ id: 'sys', role: 'ADMIN' } as any, { mode: 'written', period: 'month', dateFrom: customDate.toISOString(), dateTo: customDate.toISOString() } as any);
        if(lbCustom.filters_applied.dateFrom !== customDate.toISOString()) throw new Error("Leaderboard failed to override canned explicitly.");
        console.log('✅ Leaderboard Periods Pass.\n');

        // 3. Post-Dated Leakage & Queue Summary
        console.log('--- 3 & 4. Testing Post-Dated Leakage & Queue Summary ---');
        
        const tmrw = new Date(); tmrw.setDate(tmrw.getDate() + 1); tmrw.setHours(0,0,0,0);
        const yday = new Date(); yday.setDate(yday.getDate() - 1); yday.setHours(0,0,0,0);

        // Deal Tomorrow (Should NOT count)
        const app1 = await insertApplication(client, {
            client_id: clientId, assigned_agent_id: agentId, carrier_id: carrierId,
            product_type: 'IUL', monthly_premium: 100, annual_premium: 50000,
            payment_timing: 'POST_DATED', scheduled_draft_date: tmrw.toISOString(), submission_date: yday.toISOString() // Force old sub
        } as any);
        await client.query(`UPDATE applications SET status = 'APPROVED' WHERE id = $1`, [app1.id]);
        
        const initialAchievements = await checkAndUnlockAchievements(agentId);
        const actTestLb = await constructLeaderboardService({ id: 'sys', role: 'ADMIN' } as any, { mode: 'written', period: 'year' } as any);
        const isRankedTmrw = actTestLb.rankings.find(r => r.agent_id === agentId)?.total_written_premium || 0;
        
        console.log(`[*] Matured Tomorrow Ranking Premium: ${isRankedTmrw}`);
        if(isRankedTmrw >= 50000) throw new Error("Leakage! Tomorrow deal swept into Written prematurely.");
        console.log(`[*] Achievements unlocked for tomorrow deal: ${initialAchievements.length}`);
        if(initialAchievements.length > 0) throw new Error("Leakage! Achievements fired.");

        // Deal Yesterday (SHOULD count)
        const app2 = await insertApplication(client, {
            client_id: clientId, assigned_agent_id: agentId, carrier_id: carrierId,
            product_type: 'IUL', monthly_premium: 100, annual_premium: 50000,
            payment_timing: 'POST_DATED', scheduled_draft_date: yday.toISOString(), submission_date: yday.toISOString() // Force old sub
        } as any);
        await client.query(`UPDATE applications SET status = 'APPROVED' WHERE id = $1`, [app2.id]);

        const newAchievements = await checkAndUnlockAchievements(agentId);
        const actTestLb2 = await constructLeaderboardService({ id: 'sys', role: 'ADMIN' } as any, { mode: 'written', period: 'year' } as any);
        const isRankedYday = actTestLb2.rankings.find(r => r.agent_id === agentId)?.total_written_premium || 0;

        console.log(`[*] Matured Yesterday Ranking Premium (Should increase): ${isRankedYday}`);
        if(isRankedYday < 50000) throw new Error("Leakage! Matured deal did NOT sweep perfectly into eligible metrics!");
        console.log('✅ Post-Dated Matures Explicitly and Safely.\n');

        // All-Mode (Inflation test)
        console.log('--- 5. All Mode Deal Count Verify ---');
        const allLb = await constructLeaderboardService({ id: 'sys', role: 'ADMIN' } as any, { mode: 'all', period: 'month' } as any);
        if(allLb.rankings.length > 0) {
            console.log(`[*] Top Rank fields: ${Object.keys(allLb.rankings[0]).join(', ')}`);
            if (Object.keys(allLb.rankings[0]).includes('deal_count')) throw new Error("Inflation! Deal Count remains in All-Mode!");
        }
        console.log('✅ All Mode Count Deflated Safe.\n');

        console.log('--- SWEEP VERIFICATION 100% COMPLETE ---');
    } catch(e) {
        console.error("FAIL: ", e);
    } finally {
        client.release();
        process.exit();
    }
}

runSweepValidation();
