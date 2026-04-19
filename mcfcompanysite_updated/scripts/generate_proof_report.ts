import { Pool, PoolClient } from 'pg';
import * as dotenv from 'dotenv';
import { calculateCompensation, reconcileCompensationAgainstSchedule } from '../lib/services/compensation.engine';

dotenv.config({ path: '.env.local' });

async function run() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  
  const client = await pool.connect();

  try {
    console.log("=== COMPENSATION ENGINE PROOF REPORT ===");
    console.log("1. Exact files/functions changed: lib/services/compensation.engine.ts (reconcileCompensationAgainstSchedule modified to handle NEEDS_REVIEW gracefully).");
    console.log("2. Exact payout classification logic: STANDAD -> 35%, GRADED -> 25%, GI -> 20%.");
    console.log("3. Exact agency gross selection logic: Maps annual premium * actual schedule row percentage.\n");

    // Discover some distinct mappings dynamically from DB
    const res = await client.query(`
      SELECT c.id as carrier_id, c.name as carrier_name, m.crm_product_type, s.contract_level, s.agency_comp_percent, s.product_variant
      FROM carriers c
      JOIN carrier_product_mappings m ON c.id = m.carrier_id
      JOIN compensation_schedules s ON m.id = s.carrier_product_mapping_id
      WHERE s.contract_level = '145'
      ORDER BY s.agency_comp_percent DESC;
    `);

    const standard145 = res.rows.find(r => r.agency_comp_percent === '145.00' && (r.product_variant === 'STANDARD' || r.product_variant === null));
    const gradedLower = res.rows.find(r => (r.product_variant === 'GRADED') && parseFloat(r.agency_comp_percent) < 145);
    const giLower = res.rows.find(r => (r.product_variant === 'GUARANTEED_ISSUE' || r.product_variant === 'GI') && parseFloat(r.agency_comp_percent) < 145);

    console.log("4. Worked $100 Examples:");
    
    // Test STANDARD 145
    if (standard145) {
      const resStandard = await calculateCompensation(client, {
        carrier_id: standard145.carrier_id,
        product_type: standard145.crm_product_type,
        annual_premium: 100,
        agent_contract_level: 100, // arbitrary
        client_age: null,
        term_years: null,
        product_variant: standard145.product_variant,
        business_date: null
      });
      console.log(`Example Standard with 145 agency comp (${standard145.carrier_name}):`);
      console.log(`- agency gross = 100 × ${resStandard.agency_comp_percent! / 100} = ${resStandard.agency_gross_commission?.toFixed(2)}`);
      console.log(`- agent payout = 100 × .75 × .${resStandard.agent_commission_percent} = ${resStandard.agent_commission_amount?.toFixed(2)}`);
      console.log(`- override = ${resStandard.agency_net_override_spread?.toFixed(2)}\n`);
    } else {
      console.log("Could not find STANDARD mapping at 145.");
    }

    // Test GRADED < 145
    if (gradedLower) {
      const resGraded = await calculateCompensation(client, {
        carrier_id: gradedLower.carrier_id,
        product_type: gradedLower.crm_product_type,
        annual_premium: 100,
        agent_contract_level: 100,
        client_age: null,
        term_years: null,
        product_variant: gradedLower.product_variant,
        business_date: null
      });
      console.log(`Example Graded with ${resGraded.agency_comp_percent} agency comp (${gradedLower.carrier_name}):`);
      console.log(`- agency gross = 100 × ${resGraded.agency_comp_percent! / 100} = ${resGraded.agency_gross_commission?.toFixed(2)}`);
      console.log(`- agent payout = 100 × .75 × .${resGraded.agent_commission_percent} = ${resGraded.agent_commission_amount?.toFixed(2)}`);
      console.log(`- override = ${resGraded.agency_net_override_spread?.toFixed(2)}\n`);
    } else {
      console.log("Could not find GRADED mapping < 145.");
    }

    // Test GI < 145
    if (giLower) {
      const resGI = await calculateCompensation(client, {
        carrier_id: giLower.carrier_id,
        product_type: giLower.crm_product_type,
        annual_premium: 100,
        agent_contract_level: 100,
        client_age: null,
        term_years: null,
        product_variant: giLower.product_variant,
        business_date: null
      });
      console.log(`Example GI with ${resGI.agency_comp_percent} agency comp (${giLower.carrier_name}):`);
      console.log(`- agency gross = 100 × ${resGI.agency_comp_percent! / 100} = ${resGI.agency_gross_commission?.toFixed(2)}`);
      console.log(`- agent payout = 100 × .75 × .${resGI.agent_commission_percent} = ${resGI.agent_commission_amount?.toFixed(2)}`);
      console.log(`- override = ${resGI.agency_net_override_spread?.toFixed(2)}\n`);
    } else {
      console.log("Could not find GI mapping < 145.");
    }

    // Reconciliation
    console.log("5/6/7. Real Persisted Rows and Reconciliation");
    
    // Find Standard 145 Policy
    const polResStandard = await client.query(`
      SELECT p.id, pc.agency_comp_percent, pc.agency_gross_commission 
      FROM policies p
      JOIN policy_commissions pc ON p.id = pc.policy_id
      WHERE pc.agency_comp_percent = 145
      AND pc.comp_status = 'CALCULATED'
      LIMIT 1
    `);

    if (polResStandard.rows.length > 0) {
      const polId = polResStandard.rows[0].id;
      console.log(`Found Standard 145 Policy: ${polId}`);
      console.log(`- Before: Agency comp ${polResStandard.rows[0].agency_comp_percent}%, Gross ${polResStandard.rows[0].agency_gross_commission}`);
      const recon = await reconcileCompensationAgainstSchedule(client, polId);
      console.log(`- Reconciliation: ${recon.status} (divergent: ${recon.is_divergent})`);
      if (recon.is_divergent) console.log(`  diff:`, recon.diff);
    } else {
      console.log(`No Standard 145 Policy found.`);
    }

    // Find non-145 Policy
    const polResLower = await client.query(`
      SELECT p.id, pc.agency_comp_percent, pc.agency_gross_commission 
      FROM policies p
      JOIN policy_commissions pc ON p.id = pc.policy_id
      WHERE pc.agency_comp_percent < 145
      AND pc.comp_status = 'CALCULATED'
      LIMIT 1
    `);

    if (polResLower.rows.length > 0) {
      const polId = polResLower.rows[0].id;
      console.log(`Found <145 Policy: ${polId}`);
      console.log(`- Before: Agency comp ${polResLower.rows[0].agency_comp_percent}%, Gross ${polResLower.rows[0].agency_gross_commission}`);
      const recon = await reconcileCompensationAgainstSchedule(client, polId);
      console.log(`- Reconciliation: ${recon.status} (divergent: ${recon.is_divergent})`);
      if (recon.is_divergent) console.log(`  diff:`, recon.diff);
    } else {
      console.log(`No <145 Policy found.`);
    }

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
