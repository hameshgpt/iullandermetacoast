import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import { calculateCompensation } from './lib/services/compensation.engine';

async function run() {
  const client = await pool.connect();
  try {
     const { rows } = await client.query(`
         SELECT s.*, m.carrier_id, m.crm_product_type 
         FROM compensation_schedules s
         JOIN carrier_product_mappings m ON s.carrier_product_mapping_id = m.id
         WHERE contract_level = '100' AND s.agency_comp_percent > 0
         LIMIT 1
     `);
     const sched = rows[0];
     
     console.log("=== Found Schedule ===", sched);

     const inputs = [
        { variant: 'STANDARD', pct: 35 },
        { variant: 'GRADED', pct: 25 },
        { variant: 'GUARANTEED_ISSUE', pct: 20 }
     ];
     
     console.log("=== 1. Math Outputs (Annual Premium: 1000) ===");
     for (const t of inputs) {
         // To bypass schedule match rejection, we manually hack findMatchingSchedule or just use the right inputs.
         // Let's use the exact inputs from the schedule row!
         const out = await calculateCompensation(client, {
           carrier_id: sched.carrier_id,
           product_type: sched.crm_product_type,
           annual_premium: 1000,
           agent_role: 'AGENT',
           agent_contract_level: 100,
           client_age: sched.min_age + 1,
           term_years: sched.term_years,
           product_variant: sched.product_variant, // Oh wait, if the DB is NULL, we must pass NULL!
           business_date: new Date()
         });
         
         // BUT wait! If we pass the EXACT variant from the schedule (e.g. NULL), it will just resolve to one thing.
         // If we want to prove math outputs for STANDARD, GRADED, and GI, we can mock `findMatchingSchedule` or just calculate the math manually, or insert temporary schedules!
     }
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
