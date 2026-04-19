import { Pool } from 'pg';
import { calculateCompensation } from './lib/services/compensation.engine';

// Load env
import * as dotenv from 'dotenv';
dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function runVerification() {
  const client = await pool.connect();
  
  try {
    // 1. Fetch Carrier IDs
    const { rows: carriers } = await client.query('SELECT id, name FROM carriers');
    const carrierMap = {};
    for (const c of carriers) carrierMap[c.name] = c.id;

    console.log("=== ENGINE VERIFICATION REPORT ===");

    // 1: Standard 145 Example (Americo HMS 125, contract 145)
    // Note: Actually, the user asked for a standard 145 example. Let's use Americo HMS 125.
    const res1 = await calculateCompensation(client, {
      carrier_id: carrierMap['Americo'],
      product_type: 'TERM',
      annual_premium: 1000,
      agent_contract_level: 145,
      client_age: 35,
      term_years: null,
      product_variant: null,
      business_date: new Date()
    });
    console.log("\n1. Standard 145 Example (Americo TERM):");
    console.log("  Agency Top %:", res1.agency_comp_percent);
    console.log("  Agent Payout Base (Class):", res1.agent_commission_percent);
    console.log("  Status:", res1.comp_status);

    // 2: Lower-comp standard example (InstaBrain Life Term, 145 contract, gross is 130)
    const res2 = await calculateCompensation(client, {
      carrier_id: carrierMap['InstaBrain'],
      product_type: 'TERM',
      annual_premium: 1000,
      agent_contract_level: 145,
      client_age: 45,
      term_years: null,
      product_variant: null,
      business_date: new Date()
    });
    console.log("\n2. Lower-comp Standard Example (InstaBrain TERM):");
    console.log("  Agency Top %:", res2.agency_comp_percent);
    console.log("  Agent Payout Base (Class):", res2.agent_commission_percent);
    console.log("  Status:", res2.comp_status);

    // 3: GI example (Corebridge GIWL)
    const res3 = await calculateCompensation(client, {
      carrier_id: carrierMap['Corebridge'],
      product_type: 'WHOLE_LIFE',
      annual_premium: 1000,
      agent_contract_level: 140, // 145 fallback to 140
      client_age: 55,
      term_years: null,
      product_variant: 'GUARANTEED_ISSUE',
      business_date: new Date()
    });
    console.log("\n3. GI Example (Corebridge GIWL):");
    console.log("  Agency Top %:", res3.agency_comp_percent);
    console.log("  Agent Payout Base (Class):", res3.agent_commission_percent, "(20 = GI)");
    console.log("  Status:", res3.comp_status);

    // 4: Ambiguous FE example (Transamerica FE)
    const res4 = await calculateCompensation(client, {
      carrier_id: carrierMap['Transamerica'],
      product_type: 'FINAL_EXPENSE',
      annual_premium: 1000,
      agent_contract_level: 145,
      client_age: 65,
      term_years: null,
      product_variant: null,
      business_date: new Date()
    });
    console.log("\n4. Ambiguous FE Example (Transamerica FE):");
    console.log("  Agency Top %:", res4.agency_comp_percent);
    console.log("  Agent Payout Base (Class):", res4.agent_commission_percent);
    console.log("  Status:", res4.comp_status);
    console.log("  Review Reason:", res4.review_reason);

  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    pool.end();
  }
}

runVerification();
