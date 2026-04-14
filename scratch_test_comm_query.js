const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function checkCommissionsQuery() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  
  try {
    const { rows } = await client.query(`
      SELECT 
        pc.id,
        pc.commission_status,
        pc.agent_commission_amount,
        pc.paid_commission,
        pc.agency_gross_commission,
        pc.agency_net_override_spread,
        pc.agent_payout_class,
        pc.carrier_statement_date,
        pc.created_at,
        p.policy_number,
        p.status as policy_status,
        c.first_name as client_first_name,
        c.last_name as client_last_name,
        u.first_name as agent_first_name,
        u.last_name as agent_last_name
      FROM policy_commissions pc
      LEFT JOIN policies p ON pc.policy_id = p.id
      LEFT JOIN clients c ON p.client_id = c.id
      LEFT JOIN users u ON pc.agent_id = u.id
      LIMIT 1
    `);
    console.log(rows[0]);
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

checkCommissionsQuery();
