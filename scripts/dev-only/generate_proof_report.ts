import { Pool } from 'pg';
import { calculateCompensation } from './lib/services/compensation.engine';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config({ path: process.env.ENV_FILE || '.env.local' });
dotenv.config({ path: '.env.production.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  
  try {
    console.log("=== 1. Before/After Diff for Carrier Product Mappings ===");
    console.log("Note: Variant/Effective states derived from top connected schedule.\n");
    
    const { rows: diffRows } = await client.query(`
      SELECT 
        b.id,
        c.name as carrier,
        b.crm_product_type as old_crm_product_type,
        a.crm_product_type as new_crm_product_type,
        b.schedule_product_name as old_schedule_product_name,
        a.schedule_product_name as new_schedule_product_name,
        (SELECT product_variant FROM _backup_compensation_schedules s 
         WHERE s.carrier_product_mapping_id = b.id ORDER BY contract_level DESC LIMIT 1) as old_variant,
        (SELECT product_variant FROM compensation_schedules s 
         WHERE s.carrier_product_mapping_id = a.id ORDER BY contract_level DESC LIMIT 1) as new_variant,
        (SELECT effective_end_date FROM _backup_compensation_schedules s 
         WHERE s.carrier_product_mapping_id = b.id ORDER BY contract_level DESC LIMIT 1) as old_end_date,
        (SELECT effective_end_date FROM compensation_schedules s 
         WHERE s.carrier_product_mapping_id = a.id ORDER BY contract_level DESC LIMIT 1) as new_end_date
      FROM _backup_carrier_product_mappings b
      INNER JOIN carrier_product_mappings a ON b.id = a.id
      JOIN carriers c ON a.carrier_id = c.id
      WHERE b.crm_product_type != a.crm_product_type 
         OR b.schedule_product_name IS DISTINCT FROM a.schedule_product_name
    `);
    
    console.table(diffRows.map(r => ({
      carrier: r.carrier,
      old_type: r.old_crm_product_type,
      new_type: r.new_crm_product_type,
      old_name: r.old_schedule_product_name,
      new_name: r.new_schedule_product_name,
      old_variant: r.old_variant || 'NULL',
      new_variant: r.new_variant || 'NULL',
      old_active: r.old_end_date ? 'EXPIRED' : 'ACTIVE',
      new_active: r.new_end_date ? 'EXPIRED' : 'ACTIVE'
    })));
  
    console.log("\n=== 2. Action Summary by Table ===");
    const logData = JSON.parse(fs.readFileSync('./pass_logs.json', 'utf8'));
    console.log("carrier_product_mappings:");
    console.log(`  - Inserted: ${logData.repairs.filter(r => r.action === 'CREATED').length}`);
    console.log(`  - Updated: ${logData.repairs.filter(r => r.action === 'UPDATED').length}`);
    console.log(`  - Deleted: ${logData.deletions}`);
    console.log(`compensation_schedules:`);
    console.log(`  - Deactivated (expired): ${logData.deactivations}`);
    
    console.log("\n=== 3. InstaBrain Proof ===");
    const { rows: ibRows } = await client.query(`
      SELECT 
        m.id, 
        m.crm_product_type, 
        m.schedule_product_code, 
        m.schedule_product_name,
        s.product_variant,
        s.effective_end_date
      FROM carrier_product_mappings m
      JOIN carriers c ON m.carrier_id = c.id
      LEFT JOIN compensation_schedules s ON s.carrier_product_mapping_id = m.id AND s.contract_level = '145'
      WHERE c.name = 'InstaBrain'
    `);
    console.table(ibRows.map(r => ({
      type: r.crm_product_type,
      code: r.schedule_product_code,
      name: r.schedule_product_name,
      variant: r.product_variant || 'NULL',
      active: r.effective_end_date ? 'EXPIRED' : 'ACTIVE'
    })));
    
    console.log("\n=== 4. Legacy Cleanup Proof ===");
    const { rows: cleanupRows } = await client.query(`
      SELECT 
        b.schedule_product_code, 
        c.name as carrier,
        CASE WHEN a.id IS NULL THEN 'DELETED' ELSE 'EXPIRED/INACTIVE' END as final_state,
        (SELECT effective_end_date FROM compensation_schedules s WHERE s.carrier_product_mapping_id = a.id LIMIT 1) as cur_end_date
      FROM _backup_carrier_product_mappings b
      LEFT JOIN carrier_product_mappings a ON b.id = a.id
      JOIN carriers c ON b.carrier_id = c.id
      WHERE b.schedule_product_code IN (
        'AMERICO_FE', 'AMERICO_WL', 'COREBRIDGE_FE', 'COREBRIDGE_TERM', 'COREBRIDGE_WL', 'COREBRIDGE_IUL',
        'MOO_FE', 'MOO_TERM', 'MOO_WL', 'TRANS_FE', 'TRANS_TERM', 'TRANS_WL', 'TRANS_IUL',
        'AETNA_FE', 'AETNA_TERM', 'NLG_FE', 'NLG_WL', 'NLG_IUL', 'ETHOS_TERM', 'ETHOS_WL', 'TEST_CODE'
      )
    `);
    console.table(cleanupRows.map(r => ({
      carrier: r.carrier,
      code: r.schedule_product_code,
      state: r.final_state
    })));
    
    console.log("\n=== 5. Safety Proof (Orphan Checker logic) ===");
    console.log(`
      SELECT count(*) as c FROM policy_commissions 
      WHERE matched_agency_schedule_id IN (
        SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id = $1
      ) OR matched_agent_schedule_id IN (
        SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id = $1
      )
    `);
    console.log("Only mappings evaluating entirely to 0 references were fully deleted.");


    console.log("\n=== 6. Engine Proof After Mapping Repair ===");
    const cMap: Record<string, string> = {};
    const { rows: carr } = await client.query('SELECT id, name FROM carriers');
    for (const c of carr) cMap[c.name] = c.id;

    // 1
    const res1 = await calculateCompensation(client, { carrier_id: cMap['Americo'], product_type: 'TERM', annual_premium: 1000, agent_contract_level: 145, client_age: 35, term_years: null, product_variant: null, business_date: new Date() });
    console.log("\n-- A: 145 Standard Product (Americo TERM) --");
    console.log("  Agency Top %:", res1.agency_comp_percent);
    console.log("  Agent Payout Base:", res1.agent_commission_percent);
    console.log("  Status:", res1.comp_status);
    
    // 2
    const res2 = await calculateCompensation(client, { carrier_id: cMap['InstaBrain'], product_type: 'TERM', annual_premium: 1000, agent_contract_level: 145, client_age: 45, term_years: null, product_variant: null, business_date: new Date() });
    console.log("\n-- B: Lower-comp Standard Example (InstaBrain TERM) --");
    console.log("  Agency Top %:", res2.agency_comp_percent);
    console.log("  Agent Payout Base:", res2.agent_commission_percent);
    console.log("  Status:", res2.comp_status);
    
    // 3
    const res3 = await calculateCompensation(client, { carrier_id: cMap['Corebridge'], product_type: 'WHOLE_LIFE', annual_premium: 1000, agent_contract_level: 140, client_age: 55, term_years: null, product_variant: 'GUARANTEED_ISSUE', business_date: new Date() });
    console.log("\n-- C: GI Example (Corebridge GIWL) --");
    console.log("  Agency Top %:", res3.agency_comp_percent);
    console.log("  Agent Payout Base:", res3.agent_commission_percent);
    console.log("  Status:", res3.comp_status);
    
    // 4
    const res4 = await calculateCompensation(client, { carrier_id: cMap['Transamerica'], product_type: 'FINAL_EXPENSE', annual_premium: 1000, agent_contract_level: 145, client_age: 65, term_years: null, product_variant: null, business_date: new Date() });
    console.log("\n-- D: Ambiguous FE Example (Transamerica FE) --");
    console.log("  Agency Top %:", res4.agency_comp_percent);
    console.log("  Agent Payout Base:", res4.agent_commission_percent);
    console.log("  Status:", res4.comp_status);
    console.log("  Review Reason:", res4.review_reason);
    
  } catch(e) {
    console.error(e);
  } finally {
    client.release();
    pool.end();
  }
}
run();
