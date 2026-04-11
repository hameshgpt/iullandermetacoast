require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    
    // Check for bad rows
    const query = `
    SELECT id, agent_payout_class, agent_commission_percent, agent_advance_months, comp_status
    FROM policy_commissions
    WHERE NOT (
      (agent_payout_class = 'STANDARD' AND agent_commission_percent = 35 AND agent_advance_months = 9) OR
      (agent_payout_class = 'GRADED' AND agent_commission_percent = 25 AND agent_advance_months = 9) OR
      (agent_payout_class = 'GI' AND agent_commission_percent = 20 AND agent_advance_months = 9) OR
      (agent_payout_class = 'UNKNOWN'
       AND comp_status = 'NEEDS_REVIEW'
       AND COALESCE(agent_commission_percent, 0) = 0
       AND COALESCE(agent_advance_months, 0) = 0
       AND agent_commission_amount IS NULL)
    );
    `;
    
    const { rows } = await client.query(query);
    console.log("BAD ROWS:", rows.length);
    console.log(rows);
    
    client.release();
    process.exit(0);
}
run();
