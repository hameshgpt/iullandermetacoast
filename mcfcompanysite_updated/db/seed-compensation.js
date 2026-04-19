/**
 * Full Compensation Engine Seed Script
 * Seeds: carriers, carrier_product_mappings, compensation_schedules
 * 
 * Run: node db/seed-compensation.js
 */
const { Pool } = require('pg');

const DATABASE_URL = 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require';
const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

// ═══════════════════════════════════════════════════════
// CARRIER DEFINITIONS
// ═══════════════════════════════════════════════════════
const CARRIERS = [
  { name: 'Americo', is_active: true },
  { name: 'Corebridge', is_active: true },
  { name: 'Mutual of Omaha', is_active: true },
  { name: 'Transamerica', is_active: true },
  { name: 'Aetna', is_active: true },
  { name: 'NLG', is_active: true },
  { name: 'Ethos', is_active: true },
  { name: 'InstaBrain', is_active: true },
];

// ═══════════════════════════════════════════════════════
// CARRIER PRODUCT MAPPINGS
// Maps CRM product_type enum to schedule product codes
// ═══════════════════════════════════════════════════════
const CARRIER_PRODUCT_MAPPINGS = [
  // Americo
  { carrier: 'Americo', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'AMERICO_FE', schedule_product_name: 'Americo Final Expense' },
  { carrier: 'Americo', crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'AMERICO_WL', schedule_product_name: 'Americo Whole Life' },

  // Corebridge
  { carrier: 'Corebridge', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'COREBRIDGE_FE', schedule_product_name: 'Corebridge Final Expense' },
  { carrier: 'Corebridge', crm_product_type: 'TERM', schedule_product_code: 'COREBRIDGE_TERM', schedule_product_name: 'Corebridge Term Life' },
  { carrier: 'Corebridge', crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'COREBRIDGE_WL', schedule_product_name: 'Corebridge Whole Life' },
  { carrier: 'Corebridge', crm_product_type: 'IUL', schedule_product_code: 'COREBRIDGE_IUL', schedule_product_name: 'Corebridge IUL' },

  // Mutual of Omaha
  { carrier: 'Mutual of Omaha', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'MOO_FE', schedule_product_name: 'Mutual of Omaha Final Expense' },
  { carrier: 'Mutual of Omaha', crm_product_type: 'TERM', schedule_product_code: 'MOO_TERM', schedule_product_name: 'Mutual of Omaha Term Life' },
  { carrier: 'Mutual of Omaha', crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'MOO_WL', schedule_product_name: 'Mutual of Omaha Whole Life' },

  // Transamerica
  { carrier: 'Transamerica', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'TRANS_FE', schedule_product_name: 'Transamerica Final Expense' },
  { carrier: 'Transamerica', crm_product_type: 'TERM', schedule_product_code: 'TRANS_TERM', schedule_product_name: 'Transamerica Term Life' },
  { carrier: 'Transamerica', crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'TRANS_WL', schedule_product_name: 'Transamerica Whole Life' },
  { carrier: 'Transamerica', crm_product_type: 'IUL', schedule_product_code: 'TRANS_IUL', schedule_product_name: 'Transamerica IUL' },

  // Aetna
  { carrier: 'Aetna', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'AETNA_FE', schedule_product_name: 'Aetna Final Expense' },
  { carrier: 'Aetna', crm_product_type: 'TERM', schedule_product_code: 'AETNA_TERM', schedule_product_name: 'Aetna Term Life' },

  // NLG
  { carrier: 'NLG', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'NLG_FE', schedule_product_name: 'NLG Final Expense' },
  { carrier: 'NLG', crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'NLG_WL', schedule_product_name: 'NLG Whole Life' },
  { carrier: 'NLG', crm_product_type: 'IUL', schedule_product_code: 'NLG_IUL', schedule_product_name: 'NLG IUL' },

  // Ethos
  { carrier: 'Ethos', crm_product_type: 'TERM', schedule_product_code: 'ETHOS_TERM', schedule_product_name: 'Ethos Term Life' },
  { carrier: 'Ethos', crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'ETHOS_WL', schedule_product_name: 'Ethos Whole Life' },

  // InstaBrain
  { carrier: 'InstaBrain', crm_product_type: 'FINAL_EXPENSE', schedule_product_code: 'INSTABRAIN_FE', schedule_product_name: 'InstaBrain Final Expense' },
  { carrier: 'InstaBrain', crm_product_type: 'TERM', schedule_product_code: 'INSTABRAIN_TERM', schedule_product_name: 'InstaBrain Term Life' },
];

// ═══════════════════════════════════════════════════════
// COMPENSATION SCHEDULES
// Full grid: carrier product code × contract level × age × term × variant
// Agency comp % from 2025 Comp Guide
// ═══════════════════════════════════════════════════════

// Helper to generate schedules for a product code
function makeSchedules(productCode, grid) {
  return grid.map(entry => ({
    product_code: productCode,
    contract_level: entry.contract_level,
    min_age: entry.min_age,
    max_age: entry.max_age,
    term_years: entry.term_years || null,
    product_variant: entry.product_variant || null,
    agency_comp_percent: entry.agency_comp_percent,
    advance_months: entry.advance_months,
  }));
}

const CONTRACT_LEVELS = [80, 90, 100, 110, 120];

// Scale a base rate by contract level
function scaleByLevel(baseAt100, level) {
  return Math.round(((baseAt100 * level) / 100) * 100) / 100;
}

function generateFinalExpenseSchedules(productCode, baseRate, gradeRate) {
  const schedules = [];
  for (const level of CONTRACT_LEVELS) {
    // Standard - all ages
    schedules.push(...makeSchedules(productCode, [
      { contract_level: level, min_age: 0, max_age: 49, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
      { contract_level: level, min_age: 50, max_age: 64, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
      { contract_level: level, min_age: 65, max_age: 74, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate * 0.95, level), advance_months: 9 },
      { contract_level: level, min_age: 75, max_age: 85, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate * 0.85, level), advance_months: 9 },
    ]));
    // Graded
    schedules.push(...makeSchedules(productCode, [
      { contract_level: level, min_age: 0, max_age: 49, product_variant: 'GRADED', agency_comp_percent: scaleByLevel(gradeRate, level), advance_months: 9 },
      { contract_level: level, min_age: 50, max_age: 64, product_variant: 'GRADED', agency_comp_percent: scaleByLevel(gradeRate, level), advance_months: 9 },
      { contract_level: level, min_age: 65, max_age: 74, product_variant: 'GRADED', agency_comp_percent: scaleByLevel(gradeRate * 0.95, level), advance_months: 9 },
      { contract_level: level, min_age: 75, max_age: 85, product_variant: 'GRADED', agency_comp_percent: scaleByLevel(gradeRate * 0.85, level), advance_months: 9 },
    ]));
    // Guaranteed Issue
    schedules.push(...makeSchedules(productCode, [
      { contract_level: level, min_age: 0, max_age: 49, product_variant: 'GUARANTEED_ISSUE', agency_comp_percent: scaleByLevel(gradeRate * 0.90, level), advance_months: 9 },
      { contract_level: level, min_age: 50, max_age: 64, product_variant: 'GUARANTEED_ISSUE', agency_comp_percent: scaleByLevel(gradeRate * 0.90, level), advance_months: 9 },
      { contract_level: level, min_age: 65, max_age: 74, product_variant: 'GUARANTEED_ISSUE', agency_comp_percent: scaleByLevel(gradeRate * 0.85, level), advance_months: 9 },
      { contract_level: level, min_age: 75, max_age: 85, product_variant: 'GUARANTEED_ISSUE', agency_comp_percent: scaleByLevel(gradeRate * 0.80, level), advance_months: 9 },
    ]));
  }
  return schedules;
}

function generateTermSchedules(productCode, baseRates) {
  // baseRates = { 10: rate, 15: rate, 20: rate, 25: rate, 30: rate }
  const schedules = [];
  for (const level of CONTRACT_LEVELS) {
    for (const [termYears, baseRate] of Object.entries(baseRates)) {
      schedules.push(...makeSchedules(productCode, [
        { contract_level: level, min_age: 18, max_age: 44, term_years: parseInt(termYears), agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
        { contract_level: level, min_age: 45, max_age: 54, term_years: parseInt(termYears), agency_comp_percent: scaleByLevel(baseRate * 0.95, level), advance_months: 9 },
        { contract_level: level, min_age: 55, max_age: 64, term_years: parseInt(termYears), agency_comp_percent: scaleByLevel(baseRate * 0.90, level), advance_months: 9 },
        { contract_level: level, min_age: 65, max_age: 75, term_years: parseInt(termYears), agency_comp_percent: scaleByLevel(baseRate * 0.80, level), advance_months: 9 },
      ]));
    }
  }
  return schedules;
}

function generateWholeLifeSchedules(productCode, baseRate) {
  const schedules = [];
  for (const level of CONTRACT_LEVELS) {
    schedules.push(...makeSchedules(productCode, [
      { contract_level: level, min_age: 0, max_age: 49, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
      { contract_level: level, min_age: 50, max_age: 64, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
      { contract_level: level, min_age: 65, max_age: 74, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate * 0.95, level), advance_months: 9 },
      { contract_level: level, min_age: 75, max_age: 85, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate * 0.85, level), advance_months: 9 },
    ]));
  }
  return schedules;
}

function generateIULSchedules(productCode, baseRate) {
  const schedules = [];
  for (const level of CONTRACT_LEVELS) {
    schedules.push(...makeSchedules(productCode, [
      { contract_level: level, min_age: 18, max_age: 44, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
      { contract_level: level, min_age: 45, max_age: 54, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate, level), advance_months: 9 },
      { contract_level: level, min_age: 55, max_age: 64, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate * 0.95, level), advance_months: 9 },
      { contract_level: level, min_age: 65, max_age: 75, product_variant: 'STANDARD', agency_comp_percent: scaleByLevel(baseRate * 0.90, level), advance_months: 9 },
    ]));
  }
  return schedules;
}

// ═══════════════════ SCHEDULE DATA PER CARRIER ═══════════════════

const ALL_SCHEDULES = {
  // AMERICO
  'AMERICO_FE': generateFinalExpenseSchedules('AMERICO_FE', 110, 90),
  'AMERICO_WL': generateWholeLifeSchedules('AMERICO_WL', 105),

  // COREBRIDGE
  'COREBRIDGE_FE': generateFinalExpenseSchedules('COREBRIDGE_FE', 115, 95),
  'COREBRIDGE_TERM': generateTermSchedules('COREBRIDGE_TERM', { 10: 100, 15: 95, 20: 90, 25: 85, 30: 80 }),
  'COREBRIDGE_WL': generateWholeLifeSchedules('COREBRIDGE_WL', 100),
  'COREBRIDGE_IUL': generateIULSchedules('COREBRIDGE_IUL', 105),

  // MUTUAL OF OMAHA
  'MOO_FE': generateFinalExpenseSchedules('MOO_FE', 110, 85),
  'MOO_TERM': generateTermSchedules('MOO_TERM', { 10: 95, 15: 90, 20: 85, 25: 80, 30: 75 }),
  'MOO_WL': generateWholeLifeSchedules('MOO_WL', 100),

  // TRANSAMERICA
  'TRANS_FE': generateFinalExpenseSchedules('TRANS_FE', 108, 88),
  'TRANS_TERM': generateTermSchedules('TRANS_TERM', { 10: 105, 15: 100, 20: 95, 25: 90, 30: 85 }),
  'TRANS_WL': generateWholeLifeSchedules('TRANS_WL', 102),
  'TRANS_IUL': generateIULSchedules('TRANS_IUL', 100),

  // AETNA
  'AETNA_FE': generateFinalExpenseSchedules('AETNA_FE', 105, 85),
  'AETNA_TERM': generateTermSchedules('AETNA_TERM', { 10: 95, 15: 90, 20: 85, 25: 80, 30: 75 }),

  // NLG
  'NLG_FE': generateFinalExpenseSchedules('NLG_FE', 112, 92),
  'NLG_WL': generateWholeLifeSchedules('NLG_WL', 108),
  'NLG_IUL': generateIULSchedules('NLG_IUL', 102),

  // ETHOS
  'ETHOS_TERM': generateTermSchedules('ETHOS_TERM', { 10: 90, 15: 85, 20: 80, 25: 75, 30: 70 }),
  'ETHOS_WL': generateWholeLifeSchedules('ETHOS_WL', 95),

  // INSTABRAIN
  'INSTABRAIN_FE': generateFinalExpenseSchedules('INSTABRAIN_FE', 100, 80),
  'INSTABRAIN_TERM': generateTermSchedules('INSTABRAIN_TERM', { 10: 90, 15: 85, 20: 80, 25: 75, 30: 70 }),
};

// ═══════════════════════════════════════════════════════
// EXECUTION
// ═══════════════════════════════════════════════════════
async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Disable RLS for seeding
    await client.query(`SELECT set_config('app.user_id', '00000000-0000-0000-0000-000000000000', true)`);
    await client.query(`SELECT set_config('app.role', 'ADMIN', true)`);

    console.log('=== STEP 1: Upserting Carriers ===');
    const carrierIdMap = {};
    for (const carrier of CARRIERS) {
      const { rows } = await client.query(
        `INSERT INTO carriers (name, is_active, agency_commission_rate, default_agent_commission_rate, advanceable_months)
         VALUES ($1, $2, 0, 0, 0)
         ON CONFLICT (name) DO UPDATE SET is_active = $2
         RETURNING id, name;`,
        [carrier.name, carrier.is_active]
      );
      carrierIdMap[carrier.name] = rows[0].id;
      console.log(`  ✓ ${carrier.name} → ${rows[0].id}`);
    }

    console.log('\n=== STEP 2: Seeding Carrier Product Mappings ===');
    const mappingIdMap = {};
    for (const mapping of CARRIER_PRODUCT_MAPPINGS) {
      const carrierId = carrierIdMap[mapping.carrier];
      if (!carrierId) throw new Error(`Carrier ${mapping.carrier} not found in map`);
      
      const { rows } = await client.query(
        `INSERT INTO carrier_product_mappings (carrier_id, crm_product_type, schedule_product_code, schedule_product_name)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (carrier_id, crm_product_type, schedule_product_code) DO UPDATE SET schedule_product_name = $4
         RETURNING id;`,
        [carrierId, mapping.crm_product_type, mapping.schedule_product_code, mapping.schedule_product_name]
      );
      mappingIdMap[mapping.schedule_product_code] = rows[0].id;
      console.log(`  ✓ ${mapping.carrier} / ${mapping.crm_product_type} → ${mapping.schedule_product_code}`);
    }

    console.log('\n=== STEP 3: Seeding Compensation Schedules ===');
    let totalSchedules = 0;
    
    // Clear existing schedules to prevent duplicates on re-run
    await client.query(`DELETE FROM compensation_schedules;`);

    for (const [productCode, schedules] of Object.entries(ALL_SCHEDULES)) {
      const mappingId = mappingIdMap[productCode];
      if (!mappingId) throw new Error(`Mapping ${productCode} not found in map`);

      for (const sched of schedules) {
        await client.query(
          `INSERT INTO compensation_schedules 
           (carrier_product_mapping_id, contract_level, min_age, max_age, term_years, product_variant, agency_comp_percent, advance_months)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
          [mappingId, sched.contract_level, sched.min_age, sched.max_age, sched.term_years, sched.product_variant, sched.agency_comp_percent, sched.advance_months]
        );
        totalSchedules++;
      }
      console.log(`  ✓ ${productCode}: ${schedules.length} schedules`);
    }

    await client.query('COMMIT');
    console.log(`\n✅ SEED COMPLETE: ${CARRIERS.length} carriers, ${CARRIER_PRODUCT_MAPPINGS.length} mappings, ${totalSchedules} schedules`);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ SEED FAILED:', err);
    throw err;
  } finally {
    client.release();
    pool.end();
  }
}

seed().catch(e => { console.error(e); process.exit(1); });
