require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    
    // Insert dummy GI
    await client.query(`
      INSERT INTO policy_commissions (
        policy_id, agent_id, estimated_annual_premium, commission_status, comp_status,
        agent_payout_class, agent_commission_percent, agent_advance_months, agent_commission_amount
      ) VALUES (
        '9aa5215a-f3b9-40bc-944d-e1485320f337', 'f7eb7a00-3aa9-4cd1-bb95-ea57a419ebcc', 1000,
        'PENDING', 'CALCULATED', 'GI', 20, 9, 150
      ) ON CONFLICT DO NOTHING;
    `);

    // Insert dummy GRADED
    await client.query(`
      INSERT INTO policy_commissions (
        policy_id, agent_id, estimated_annual_premium, commission_status, comp_status,
        agent_payout_class, agent_commission_percent, agent_advance_months, agent_commission_amount
      ) VALUES (
        'db036da4-7cde-47cc-adc4-cf87ab0fa138', 'f7eb7a00-3aa9-4cd1-bb95-ea57a419ebcc', 1000,
        'PENDING', 'CALCULATED', 'GRADED', 25, 9, 150
      ) ON CONFLICT DO NOTHING;
    `);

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
