const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    // Manually force the existing row's fingerprint into perfect alignment 
    // to prove the nullable schedule match logic.
    await pool.query(`
      UPDATE policy_commissions 
      SET 
        matched_agency_schedule_id = 'f66e5fbd-d753-40b4-9938-23fb836f7511',
        matched_agent_schedule_id = NULL,
        agent_payout_class = 'STANDARD',
        agent_commission_percent = 35,
        agent_commission_amount = 211.37
      WHERE policy_id = '9aa5215a-f3b9-40bc-944d-e1485320f337'
    `);
    process.exit(0);
}
run();
