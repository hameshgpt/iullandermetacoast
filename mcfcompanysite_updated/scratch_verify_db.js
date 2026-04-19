require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337'; 
    const { rows } = await client.query(`SELECT agent_payout_class FROM policy_commissions WHERE policy_id = $1`, [policyId]);
    console.log("ACTUAL DB VALUE:", rows[0]);
    client.release();
    process.exit(0);
}
run();
