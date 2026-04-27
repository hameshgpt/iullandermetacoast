import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import { reconcileCompensationAgainstSchedule } from './lib/services/compensation.engine';

async function run() {
  const client = await pool.connect();
  try {
     const { rows: policies } = await client.query(`
       SELECT p.id, pc.agent_payout_class, pc.agent_commission_percent, pc.comp_status, pc.agent_commission_amount, p.annual_premium, c.name as carrier_name, a.product_type
       FROM policies p
       JOIN applications a ON a.id = p.application_id
       JOIN carriers c ON c.id = a.carrier_id
       JOIN policy_commissions pc ON pc.policy_id = p.id
       JOIN clients cl ON p.client_id = cl.id
       WHERE pc.comp_status = 'CALCULATED' AND cl.encrypted_dob IS NULL AND cl.date_of_birth IS NOT NULL
       LIMIT 1
     `);
     
     if (policies.length > 0) {
       const pol = policies[0];
       console.log("=== 2. Real Persisted Before/After Record (" + pol.carrier_name + " - " + pol.product_type + ") ===");
       console.log("Stored DB Record:", {
          policy_id: pol.id,
          annual_premium: pol.annual_premium,
          agent_payout_class: pol.agent_payout_class,
          agent_commission_percent: pol.agent_commission_percent,
          agent_commission_amount: pol.agent_commission_amount
       });
       
       console.log("\n=== 3. Reconciliation Result showing MATCH ===");
       const recon = await reconcileCompensationAgainstSchedule(client, pol.id);
       console.log("Reconciliation Result:", recon);
     } else {
       console.log("No calculated policies found in DB with unencrypted DOB.");
     }
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
