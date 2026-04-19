const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337';
    
    // Simulate what the DB returned
    const { rows } = await pool.query(`SELECT * FROM policy_commissions WHERE policy_id = $1`, [policyId]);
    const stored = rows[0];

    const storedFingerprint = {
        matched_agent_schedule_id: stored.matched_agent_schedule_id,
        agent_payout_class: stored.agent_payout_class,
        agent_commission_percent: stored.agent_commission_percent != null ? Number(stored.agent_commission_percent) : null,
        agent_commission_amount: stored.agent_commission_amount != null ? Number(stored.agent_commission_amount) : null,
    };

    // Simulate what calculateCompensation returned
    const recalculatedFingerprint = {
        matched_agent_schedule_id: 'd23a146a-d31e-4706-9993-6471bae2f830',
        agent_payout_class: 'STANDARD',
        agent_commission_percent: 35,
        agent_commission_amount: 211.37
    };

    console.log("=== COMPARISON DEBUG ===");
    console.log("1. storedFingerprint.agent_payout_class:", storedFingerprint.agent_payout_class);
    console.log("2. recalculatedFingerprint.agent_payout_class:", recalculatedFingerprint.agent_payout_class);
    console.log("3. storedFingerprint.agent_commission_amount:", storedFingerprint.agent_commission_amount);
    console.log("4. recalculatedFingerprint.agent_commission_amount:", recalculatedFingerprint.agent_commission_amount);

    console.log("MATCH 1:", storedFingerprint.agent_payout_class === recalculatedFingerprint.agent_payout_class);
    console.log("MATCH 2:", storedFingerprint.agent_commission_amount === recalculatedFingerprint.agent_commission_amount);
    console.log("MATCH 3:", storedFingerprint.agent_payout_class !== 'UNKNOWN');

    process.exit(0);
}

run();
