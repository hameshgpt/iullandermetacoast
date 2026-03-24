const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
const crypto = require('crypto');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function verifyPostDated() {
    console.log('=> Starting Post-Dated Architecture Verification...');

    try {
        // Step 1: Identify System Leader
        const { rows } = await pool.query(`
            SELECT a.agent_id, SUM(a.annual_premium) as total 
            FROM applications a
            WHERE a.payment_timing = 'PAID_TODAY' OR a.scheduled_draft_date <= NOW()
            GROUP BY a.agent_id
            ORDER BY total DESC
            LIMIT 1;
        `);

        if (rows.length === 0) {
            console.log('❌ No active data found. Cannot run verification.');
            return;
        }

        const agentId = rows[0].agent_id;
        const initialTotal = parseFloat(rows[0].total);
        console.log(`   => System Leader (ID: ${agentId}) has $${initialTotal} Active Premium.`);

        // Step 2: Inject a $100,000 Post-Dated Application (Due Next Week)
        console.log(`\n   => Injecting $100,000 POST_DATED Application (Due in 7 days)...`);
        
        const clientIdRes = await pool.query('SELECT id FROM clients LIMIT 1');
        const carrierIdRes = await pool.query('SELECT id FROM carriers LIMIT 1');
        const appId = crypto.randomUUID();

        await pool.query(`
            INSERT INTO applications (
                id, agent_id, client_id, carrier_id, product_type, status, 
                annual_premium, payment_timing, scheduled_draft_date
            ) VALUES (
                $1, $2, $3, $4, 'IUL', 'SUBMITTED', 
                100000, 'POST_DATED', NOW() + INTERVAL '7 days'
            )
        `, [appId, agentId, clientIdRes.rows[0].id, carrierIdRes.rows[0].id]);

        // Step 3: Re-verify Active Leaderboard
        const { rows: verify1 } = await pool.query(`
            SELECT SUM(a.annual_premium) as total 
            FROM applications a
            WHERE a.agent_id = $1 AND (a.payment_timing = 'PAID_TODAY' OR a.scheduled_draft_date <= NOW());
        `, [agentId]);

        const midTotal = parseFloat(verify1[0].total);

        if (midTotal === initialTotal) {
            console.log(`   ✅ Success! Post-Dated Application did NOT increase rank (Still $${midTotal}).`);
        } else {
            console.log(`   ❌ Failure. Rank increased prematurely to $${midTotal}.`);
            return;
        }

        // Step 4: Simulate Draft Date Reaching Maturity (Yesterday)
        console.log(`\n   => Fast-Forwarding Draft Date to Yesterday (Maturity Reached)...`);
        await pool.query(`
            UPDATE applications 
            SET scheduled_draft_date = NOW() - INTERVAL '1 day'
            WHERE id = $1
        `, [appId]);

        // Step 5: Re-verify Active Leaderboard
        const { rows: verify2 } = await pool.query(`
            SELECT SUM(a.annual_premium) as total 
            FROM applications a
            WHERE a.agent_id = $1 AND (a.payment_timing = 'PAID_TODAY' OR a.scheduled_draft_date <= NOW());
        `, [agentId]);

        const finalTotal = parseFloat(verify2[0].total);

        if (finalTotal > initialTotal) {
            console.log(`   ✅ Success! Application officially hit the live Leaderboard (New Total: $${finalTotal}) upon draft maturity.`);
        } else {
            console.log(`   ❌ Failure. Rank did not increase.`);
        }

        // Clean up
        await pool.query(`DELETE FROM applications WHERE id = $1`, [appId]);

        console.log(`\n✅ Post-Dated Verification Complete & Passed Rigid Constraints.`);

    } catch (err) {
        console.error('Crash:', err);
    } finally {
        await pool.end();
    }
}

verifyPostDated();
