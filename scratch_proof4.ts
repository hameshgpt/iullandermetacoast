import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import { calculateCompensation, reconcileCompensationAgainstSchedule } from './lib/services/compensation.engine';

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== 1. Math Outputs (Annual Premium: 1000, Contract 100, Agency Comp 100) ===");
    // We mock the DB query for finding schedules if we have to, or we can just find a real mapping.
    // Let's find an Ethos mapping
    const res = await client.query(`SELECT id, carrier_id FROM carrier_product_mappings WHERE crm_product_type = 'TERM' LIMIT 1`);
    const mapping = res.rows[0];
    
    if (mapping) {
      const inputs = [
        { variant: 'STANDARD', type: 'TERM' },
        { variant: 'GRADED', type: 'TERM' },
        { variant: 'GI', type: 'TERM' }
      ];
      for (const t of inputs) {
         const out = await calculateCompensation(client, {
           carrier_id: mapping.carrier_id,
           product_type: t.type,
           annual_premium: 1000,
           agent_role: 'AGENT',
           agent_contract_level: 100,
           client_age: 35,
           term_years: 10,
           product_variant: t.variant,
           business_date: new Date()
         });
         console.log(`${t.variant} -> agent_commission_percent: ${out.agent_commission_percent}%, agent_commission_amount: $${out.agent_commission_amount}`);
      }
    }

    console.log("\n=== 2. Real Persisted Before/After Ethos Record ===");
    const { rows: policies } = await client.query(`
       SELECT p.id, pc.agent_payout_class, pc.agent_commission_percent, pc.comp_status
       FROM policies p
       JOIN applications a ON a.id = p.application_id
       JOIN policy_commissions pc ON pc.policy_id = p.id
       WHERE a.carrier_id = (SELECT id FROM carriers WHERE name ILIKE '%Ethos%' LIMIT 1)
       LIMIT 1
    `);
    
    if (policies.length > 0) {
       console.log("BEFORE:", policies[0]);
       
       // Reconcile
       console.log("\n=== 3. Reconciliation Result ===");
       const recon = await reconcileCompensationAgainstSchedule(client, policies[0].id);
       console.log("RECON:", JSON.stringify(recon, null, 2));
    } else {
       console.log("No Ethos policy found.");
    }
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
