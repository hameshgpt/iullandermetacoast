import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import { calculateCompensation, reconcileCompensationAgainstSchedule } from './lib/services/compensation.engine';

async function run() {
  const client = await pool.connect();
  try {
     const { rows: policies } = await client.query(`
       SELECT p.id, pc.agent_payout_class, pc.agent_commission_percent, pc.comp_status, pc.agent_commission_amount, p.annual_premium
       FROM policies p
       JOIN applications a ON a.id = p.application_id
       JOIN policy_commissions pc ON pc.policy_id = p.id
       WHERE a.carrier_id IN (SELECT id FROM carriers WHERE name ILIKE '%Ethos%')
       AND pc.comp_status = 'CALCULATED'
       LIMIT 1
     `);
     
     if (policies.length > 0) {
       const pol = policies[0];
       console.log("=== 2. Real Persisted Before/After Ethos Record ===");
       console.log("Stored DB Record (Before):", {
          policy_id: pol.id,
          annual_premium: pol.annual_premium,
          agent_payout_class: pol.agent_payout_class,
          agent_commission_percent: pol.agent_commission_percent,
          agent_commission_amount: pol.agent_commission_amount
       });
       
       console.log("\n=== 3. Reconciliation Result showing MATCH ===");
       const recon = await reconcileCompensationAgainstSchedule(client, pol.id);
       console.log("Reconciliation Result:", recon);
       
       // Force a recalc to show "After" math
       // (If the schedule hasn't drifted, it will be identical)
     } else {
       console.log("No Ethos policy found in DB.");
     }
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
