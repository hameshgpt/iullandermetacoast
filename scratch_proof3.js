require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    
    const { rows: agents } = await client.query('SELECT id FROM users LIMIT 1');
    const { rows: policies } = await client.query('SELECT id FROM policies LIMIT 2');
    
    // Insert dummy GI
    await client.query(`
      INSERT INTO policy_commissions (
        policy_id, agent_id, estimated_annual_premium, commission_status, comp_status,
        agent_payout_class, agent_commission_percent, agent_advance_months, agent_commission_amount
      ) VALUES (
        $1, $2, 1000,
        'PENDING', 'CALCULATED', 'GI', 20, 9, 150
      ) ON CONFLICT DO NOTHING;
    `, [policies[0].id, agents[0].id]);

    // Insert dummy GRADED
    await client.query(`
      INSERT INTO policy_commissions (
        policy_id, agent_id, estimated_annual_premium, commission_status, comp_status,
        agent_payout_class, agent_commission_percent, agent_advance_months, agent_commission_amount
      ) VALUES (
        $3, $4, 1000,
        'PENDING', 'CALCULATED', 'GRADED', 25, 9, 150
      ) ON CONFLICT DO NOTHING;
    `, [policies[1].id, agents[0].id]);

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
