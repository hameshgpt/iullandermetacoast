const { Pool } = require('pg');
require('dotenv').config({path: '.env.local'});
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function inject() {
  const agentRes = await pool.query("SELECT id FROM users WHERE email='test_agent@metacoast.local' LIMIT 1");
  const agentId = agentRes.rows[0].id;
  const carrierRes = await pool.query("SELECT id FROM carriers LIMIT 1");
  const carrierId = carrierRes.rows[0].id;
  const leadSourceRes = await pool.query("SELECT id FROM lead_sources LIMIT 1");
  const leadSourceId = leadSourceRes.rows[0].id;
  const { rows: newClient } = await pool.query(`INSERT INTO clients (first_name, last_name, phone, state, date_of_birth, agent_id) VALUES ('Smoke', 'Test', '+15555550000', 'CA', '1980-01-01', $1) RETURNING id`, [agentId]);
  const clientId = newClient[0].id;
  
  const { rows: newApp } = await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_type, payment_timing, submission_date, annual_premium, monthly_premium, lead_source_id) VALUES ($1, $2, $3, 'TERM', 'PAID_TODAY', NOW(), 1200, 100, $4) RETURNING id`, [clientId, agentId, carrierId, leadSourceId]);
  const appId = newApp[0].id;
  
  const { rows: newPolicy } = await pool.query(`INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, status, effective_date, annual_premium, monthly_premium) VALUES ($1, $2, $3, $4, 'SMK-001', 'IN_FORCE', NOW(), 1200, 100) RETURNING id`, [appId, clientId, agentId, carrierId]);
  const policyId = newPolicy[0].id;
  
  // 35% of 1200 is 420. But advance amount math handles that. Amount is generic.
  await pool.query(`INSERT INTO policy_commissions (policy_id, agent_id, commission_status, comp_status, estimated_annual_premium, agent_commission_amount, agent_payout_class, agent_commission_percent, agent_advance_months) VALUES ($1, $2, 'PENDING', 'CALCULATED', 1200, 315, 'STANDARD', 35, 9)`, [policyId, agentId]);
  
  console.log("Injected pending deal for policy ID:", policyId);
  await pool.end();
}
inject().catch(console.error);
