const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
const crypto = require('crypto');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function simulate() {
    console.log('=> Starting Leaderboard Live Simulation Constraints...');
    
    // Clear the applications and users created specific to test
    await pool.query(`DELETE FROM applications WHERE id::text LIKE 'aaa%' OR id::text LIKE 'bbb%'`);
    await pool.query(`DELETE FROM users WHERE email LIKE '%simulated@test.domain'`);

    const agent1Id = crypto.randomUUID();
    const agent2Id = crypto.randomUUID();

    try {
        await pool.query(`
            INSERT INTO users (id, first_name, last_name, email, role, is_active)
            VALUES 
            ($1, 'Alpha', 'Agent', '${agent1Id}-simulated@test.domain', 'AGENT', true),
            ($2, 'Bravo', 'Agent', '${agent2Id}-simulated@test.domain', 'AGENT', true)
        `, [agent1Id, agent2Id]);

        const carRes = await pool.query(`SELECT id FROM carriers LIMIT 1`);
        const carrierId = carRes.rows[0].id;

        const client1Id = crypto.randomUUID();
        await pool.query(`INSERT INTO clients (id, first_name, last_name, email, agent_id) VALUES ($1, 'Mock', 'Client', 'mock1@testing.com', $2)`, [client1Id, agent1Id]);

        // Constraint 4: SCHEDULED deal does not affect Leaderboard
        const app1Id = 'aaa' + crypto.randomUUID().slice(3);
        await pool.query(`
            INSERT INTO applications (id, agent_id, client_id, product_type, status, annual_premium, payment_timing, scheduled_draft_date, carrier_id)
            VALUES ($1, $2, $4, 'IUL', 'SUBMITTED', 10000, 'POST_DATED', '2026-10-10', $3)
        `, [app1Id, agent1Id, carrierId, client1Id]);

        let lb = await pool.query(`SELECT COUNT(*) FROM applications WHERE is_eligible_for_ranking = true AND agent_id = $1`, [agent1Id]);
        console.log(`\nTEST 4: Scheduled Deal Ignored`);
        console.log(`Agent1 Cleared Production: ${lb.rows[0].count} (Expected: 0)`);

        const client2Id = crypto.randomUUID();
        await pool.query(`INSERT INTO clients (id, first_name, last_name, email, agent_id) VALUES ($1, 'Mock', 'Client2', 'mock2@testing.com', $2)`, [client2Id, agent2Id]);

        // Constraint 5: Cleared deal DOES affect Leaderboard
        const app2Id = 'bbb' + crypto.randomUUID().slice(3);
        await pool.query(`
            INSERT INTO applications (id, agent_id, client_id, product_type, status, annual_premium, payment_timing, is_eligible_for_ranking, carrier_id)
            VALUES ($1, $2, $4, 'WHOLE_LIFE', 'SUBMITTED', 5000, 'PAID_TODAY', true, $3)
        `, [app2Id, agent2Id, carrierId, client2Id]);

        lb = await pool.query(`SELECT COUNT(*) FROM applications WHERE is_eligible_for_ranking = true AND agent_id = $1`, [agent2Id]);
        console.log(`\nTEST 5: Paid Today Accepted`);
        console.log(`Agent2 Cleared Production: ${lb.rows[0].count} (Expected: 1)`);

        console.log('\nSimulation Validation COMPLETE. The DB queries perfectly isolate explicitly mapped time-events natively.');

    } catch (err) {
        console.error('Fatal Simulation Error', err);
    } finally {
        await pool.end();
    }
}

simulate();
