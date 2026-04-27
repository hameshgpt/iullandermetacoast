import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import { calculateCompensation, reconcileCompensationAgainstSchedule } from './lib/services/compensation.engine';

async function run() {
  const client = await pool.connect();
  try {
     const { rows: mappings } = await client.query(`
         SELECT id, carrier_id, crm_product_type 
         FROM carrier_product_mappings
         WHERE id IN (
             SELECT carrier_product_mapping_id 
             FROM compensation_schedules 
             WHERE product_variant IS NULL
         )
         LIMIT 1
     `);
     
     const mapping = mappings[0];
     
     console.log("=== 1. Math Outputs (Annual Premium: 1000, Contract 100) ===");
     const inputs = [
        { variant: 'STANDARD' },
        { variant: 'GRADED' },
        { variant: 'GUARANTEED_ISSUE' }
     ];
     for (const t of inputs) {
         const out = await calculateCompensation(client, {
           carrier_id: mapping.carrier_id,
           product_type: mapping.crm_product_type,
           annual_premium: 1000,
           agent_role: 'AGENT',
           agent_contract_level: 100,
           client_age: 35,
           term_years: null,
           product_variant: t.variant,
           business_date: new Date()
         });
         console.log(`${t.variant} (${out.comp_status}) -> class: ${out.agent_payout_class}, pct: ${out.agent_commission_percent}%, amt: $${out.agent_commission_amount}, reason: ${out.review_reason}`);
     }
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
