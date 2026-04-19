require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    const standard = await client.query(`SELECT agent_payout_class, agent_commission_percent, agent_advance_months FROM policy_commissions WHERE agent_payout_class = 'STANDARD' LIMIT 1`);
    const graded = await client.query(`SELECT agent_payout_class, agent_commission_percent, agent_advance_months FROM policy_commissions WHERE agent_payout_class = 'GRADED' LIMIT 1`);
    const gi = await client.query(`SELECT agent_payout_class, agent_commission_percent, agent_advance_months FROM policy_commissions WHERE agent_payout_class = 'GI' LIMIT 1`);
    console.log(standard.rows[0]);
    console.log(graded.rows[0]);
    console.log(gi.rows[0]);
    client.release();
    process.exit(0);
}
run();
