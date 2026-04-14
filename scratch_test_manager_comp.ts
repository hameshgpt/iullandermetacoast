const { Pool } = require('pg');
const { calculateCompensation } = require('./lib/services/compensation.engine.ts');

require('dotenv').config({ path: '.env.local' });

async function verify() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  
  try {
    const annualPremium = 1000;
    
    // Get valid mapping
    const { rows: mappingRows } = await client.query(`
       SELECT c.carrier_id, c.crm_product_type 
       FROM carrier_product_mappings c 
       JOIN compensation_schedules s ON c.id = s.carrier_product_mapping_id
       WHERE c.crm_product_type = 'TERM'
       LIMIT 1;
    `);
    
    const validCarrierId = mappingRows[0].carrier_id;
    const validProductType = mappingRows[0].crm_product_type;

    // Test 1: Regular AGENT (contract_level: 80, role: AGENT)
    console.log('--- Regular AGENT (Contract Level 80) ---');
    const agentStandard = await calculateCompensation(client, {
      carrier_id: validCarrierId,
      product_type: validProductType,
      annual_premium: annualPremium,
      agent_role: 'AGENT',
      agent_contract_level: 80,
      client_age: 35,
      term_years: null,
      product_variant: 'STANDARD',
      business_date: new Date()
    });
    console.log(`STANDARD: Pays ${agentStandard.agent_commission_percent}% ($${agentStandard.agent_commission_amount}). Agency Gross: $${agentStandard.agency_gross_commission}. Net Margin: $${agentStandard.agency_net_override_spread}`);
    
    const agentGraded = await calculateCompensation(client, {
      carrier_id: validCarrierId,
      product_type: validProductType,
      annual_premium: annualPremium,
      agent_role: 'AGENT',
      agent_contract_level: 80,
      client_age: 35,
      term_years: null,
      product_variant: 'GRADED',
      business_date: new Date()
    });
    console.log(`GRADED: Pays ${agentGraded.agent_commission_percent}% ($${agentGraded.agent_commission_amount})`);
    
    const agentGI = await calculateCompensation(client, {
      carrier_id: validCarrierId,
      product_type: validProductType,
      annual_premium: annualPremium,
      agent_role: 'AGENT',
      agent_contract_level: 80,
      client_age: 35,
      term_years: null,
      product_variant: 'GUARANTEED_ISSUE',
      business_date: new Date()
    });
    console.log(`GI: Pays ${agentGI.agent_commission_percent}% ($${agentGI.agent_commission_amount})`);

    // Test 2: MANAGER (contract_level: 100, role: MANAGER)
    console.log('\n--- MANAGER (Contract Level 100) ---');
    const managerStandard = await calculateCompensation(client, {
      carrier_id: validCarrierId,
      product_type: validProductType,
      annual_premium: annualPremium,
      agent_role: 'MANAGER',
      agent_contract_level: 100,
      client_age: 35,
      term_years: null,
      product_variant: 'STANDARD',
      business_date: new Date()
    });
    console.log(`STANDARD: Pays ${managerStandard.agent_commission_percent}% ($${managerStandard.agent_commission_amount}). Agency Gross: $${managerStandard.agency_gross_commission}. Net Margin: $${managerStandard.agency_net_override_spread}`);
    
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

verify();
