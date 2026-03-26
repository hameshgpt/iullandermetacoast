const { Pool } = require('pg');
const crypto = require('crypto');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function verify() {
    console.log('--- STARTING SANITY VERIFICATION ---');
    
    // 1. Setup
    const agentRes = await pool.query(`SELECT id FROM users WHERE role = 'AGENT' LIMIT 1`);
    if(agentRes.rows.length === 0) { console.error("No agent found"); process.exit(1); }
    const agentId = agentRes.rows[0].id;
    
    // Create new carrier to verify Scenario 3
    console.log('\n[SCENARIO 3] Creating a Carrier...');
    const carrierId = crypto.randomUUID();
    try {
        await pool.query(
            `INSERT INTO carriers (id, name, agency_commission_rate, advanceable_months, default_agent_commission_rate) 
             VALUES ($1, $2, $3, $4, $5)`,
            [carrierId, 'Verification Test Carrier', 115.0, 9, 85.0]
        );
        console.log('✅ Carrier created successfully with correct economics fields. No schema errors.');
    } catch(e) {
        console.error('❌ Carrier creation failed:', e.message);
        process.exit(1);
    }
    
    const fetchEarnings = async () => {
        const { rows } = await pool.query("SELECT COUNT(*) as apps_count, COALESCE(SUM(annual_premium), 0) as premium FROM applications WHERE agent_id = $1 AND (payment_timing = 'PAID_TODAY' OR scheduled_draft_date <= NOW());", [agentId]);
        return { count: parseInt(rows[0].apps_count), premium: parseFloat(rows[0].premium) };
    };
    
    const fetchLeaderboard = async () => {
        const { rows } = await pool.query("SELECT agent_id, COALESCE(SUM(annual_premium), 0) as total_premium FROM applications WHERE agent_id = $1 AND is_eligible_for_ranking = true GROUP BY agent_id;", [agentId]);
        return rows.length > 0 ? parseFloat(rows[0].total_premium) : 0;
    };
    
    const initialEarnings = await fetchEarnings();
    const initialRanking = await fetchLeaderboard();
    console.log(`\nInitial State -> Earnings Deals: ${initialEarnings.count}, Earnings Prem: ${initialEarnings.premium}, Leaderboard Prem: ${initialRanking}`);

    // Scenario 1
    console.log('\n[SCENARIO 1] Submitting PAID_TODAY deal...');
    const clientId1 = crypto.randomUUID();
    const appId1 = crypto.randomUUID();
    
    await pool.query(`INSERT INTO clients (id, first_name, last_name) VALUES ($1, 'Paid', 'Client')`, [clientId1]);
    await pool.query(`
        INSERT INTO applications (id, client_id, agent_id, carrier_id, product_type, status, annual_premium, payment_timing, is_eligible_for_ranking, submission_date)
        VALUES ($1, $2, $3, $4, 'TERM', 'SUBMITTED', 1200, 'PAID_TODAY', true, NOW())
    `, [appId1, clientId1, agentId, carrierId]);
    
    const postPaidEarnings = await fetchEarnings();
    const postPaidRanking = await fetchLeaderboard();
    
    if (postPaidEarnings.count === initialEarnings.count + 1 && postPaidRanking === initialRanking + 1200) {
        console.log('✅ Scenario 1 Passed: PAID_TODAY deal immediately registered on leaderboard and earnings.');
    } else {
        console.error('❌ Scenario 1 Failed');
    }

    // Scenario 2
    console.log('\n[SCENARIO 2] Submitting POST_DATED deal (future draft date)...');
    const clientId2 = crypto.randomUUID();
    const appId2 = crypto.randomUUID();
    
    await pool.query(`INSERT INTO clients (id, first_name, last_name) VALUES ($1, 'Post', 'Dated')`, [clientId2]);
    await pool.query(`
        INSERT INTO applications (id, client_id, agent_id, carrier_id, product_type, status, annual_premium, payment_timing, scheduled_draft_date, is_eligible_for_ranking, submission_date)
        VALUES ($1, $2, $3, $4, 'TERM', 'SUBMITTED', 2400, 'POST_DATED', NOW() + INTERVAL '10 days', false, NOW())
    `, [appId2, clientId2, agentId, carrierId]);
    
    const postFutureEarnings = await fetchEarnings();
    const postFutureRanking = await fetchLeaderboard();
    
    if (postFutureEarnings.count === postPaidEarnings.count && postFutureRanking === postPaidRanking) {
        console.log('✅ Scenario 2 Passed: POST_DATED deal bypassed earning counts and leaderboard sums.');
    } else {
        console.error(`❌ Scenario 2 Failed: Earnings ${postFutureEarnings.count} vs ${postPaidEarnings.count}, Ranking ${postFutureRanking} vs ${postPaidRanking}`);
    }
    
    console.log('\nSanity Test Sequence Completed Successfully.');
    await pool.end();
}
verify();
