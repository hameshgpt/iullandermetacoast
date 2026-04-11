const { Pool } = require('pg');
require('dotenv').config({ path: process.env.ENV_FILE || '.env.local' });
require('dotenv').config({ path: '.env.production.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const logs = [];
function log(msg) {
  console.log(msg);
  logs.push(msg);
}

const matrix = [
  // Carrier, OldCode, New Product Enum, Schedule Name, Variant, Expected_GI_or_Graded_Status
  ["Americo", "HMS 125", "TERM", "Americo HMS 125", null, "STANDARD"],
  ["Americo", "Eagle Premier", "FINAL_EXPENSE", "Americo Eagle Premier", null, "UNKNOWN"],
  ["Aetna", "Whole Life", "WHOLE_LIFE", "Aetna Whole Life", "STANDARD", "STANDARD"],
  ["Corebridge", "GIWL", "WHOLE_LIFE", "Corebridge GIWL", "GUARANTEED_ISSUE", "GUARANTEED_ISSUE"],
  ["Corebridge", "SIWL", "WHOLE_LIFE", "Corebridge SIWL", "STANDARD", "STANDARD"],
  ["Ethos", "LGA Prime", "TERM", "Ethos LGA Prime", null, "STANDARD"],
  ["Ethos", "TruStage TAWL", "WHOLE_LIFE", "Ethos TruStage TAWL", "STANDARD", "STANDARD"],
  ["Ethos", "TruStage SITL", "TERM", "Ethos TruStage SITL", null, "STANDARD"],
  ["Ethos", "TruStage GAWL", "WHOLE_LIFE", "Ethos TruStage GAWL", null, "UNKNOWN"], 
  ["Ethos", "Ameritas IUL", "IUL", "Ethos Ameritas IUL", null, "STANDARD"],
  ["Ethos", "Ameritas SI Term", "TERM", "Ethos Ameritas SI Term", null, "STANDARD"],
  ["Ethos", "JH ROP", "TERM", "Ethos JH ROP", null, "STANDARD"],
  ["Mutual of Omaha", "Term Life Express", "TERM", "MOO Term Life Express", null, "STANDARD"],
  ["Mutual of Omaha", "Final Expense", "FINAL_EXPENSE", "MOO Final Expense", null, "UNKNOWN"], 
  ["Mutual of Omaha", "IUL", "IUL", "MOO IUL", null, "STANDARD"],
  ["Mutual of Omaha", "Children's Whole Life", "WHOLE_LIFE", "MOO Children's WL", "STANDARD", "STANDARD"],
  ["Mutual of Omaha", "IULE", "IUL", "MOO IULE", null, "STANDARD"],
  ["Mutual of Omaha", "Term Life Answers", "TERM", "MOO Term Life Answers", null, "STANDARD"],
  ["Mutual of Omaha", "Accidental Death", "TERM", "MOO Accidental Death", null, "STANDARD"],
  ["NLG", "Universal Life", "IUL", "NLG Universal Life", null, "STANDARD"],
  ["Transamerica", "FE", "FINAL_EXPENSE", "Transamerica FE", null, "UNKNOWN"],
  ["Transamerica", "UL", "IUL", "Transamerica UL", null, "STANDARD"]
];

const instabrain = [
  ["Life Term", "TERM", "InstaBrain Life Term", null, 145, 130],
  ["Senior Life Term/WL", "WHOLE_LIFE", "InstaBrain Senior Term/WL", "STANDARD", 145, 90],
  ["Final Expense WL", "FINAL_EXPENSE", "InstaBrain Final Expense WL", null, 145, 128],
  ["Guaranteed Issue WL", "WHOLE_LIFE", "InstaBrain GI WL", "GUARANTEED_ISSUE", 145, 73],
  ["Accidental", "TERM", "InstaBrain Accidental", null, 145, 90]
];

async function runPass() {
  const client = await pool.connect();
  let deactivatedCount = 0;
  let deletedCount = 0;
  try {
    await client.query('BEGIN');
    
    // Create backup if not exists
    await client.query('DROP TABLE IF EXISTS _backup_carrier_product_mappings');
    await client.query('CREATE TABLE _backup_carrier_product_mappings AS SELECT * FROM carrier_product_mappings');
    await client.query('DROP TABLE IF EXISTS _backup_compensation_schedules');
    await client.query('CREATE TABLE _backup_compensation_schedules AS SELECT * FROM compensation_schedules');
    
    const repairLog = [];
    
    // Fix existing mappings
    for (const [cName, oldCode, enumType, schedName, variantCls] of matrix) {
      const cRes = await client.query('SELECT id FROM carriers WHERE name = $1', [cName]);
      if (!cRes.rows.length) {
        log(`WARNING: Carrier ${cName} not found!`);
        continue;
      }
      const cId = cRes.rows[0].id;
      
      const mRes = await client.query('SELECT * FROM carrier_product_mappings WHERE carrier_id = $1 AND schedule_product_code = $2', [cId, oldCode]);
      if (mRes.rows.length) {
        let oldRow = mRes.rows[0];
        let oldEnum = oldRow.crm_product_type;
        let newEnum = enumType;
        
        await client.query(
          'UPDATE carrier_product_mappings SET crm_product_type = $1, schedule_product_name = $2 WHERE id = $3',
          [newEnum, schedName, oldRow.id]
        );
        
        if (variantCls) {
          await client.query(
            'UPDATE compensation_schedules SET product_variant = $1::product_variant_enum WHERE carrier_product_mapping_id = $2',
            [variantCls, oldRow.id]
          );
        } else {
            await client.query(
              'UPDATE compensation_schedules SET product_variant = NULL WHERE carrier_product_mapping_id = $1',
              [oldRow.id]
            );
        }
        
        repairLog.push({carrier: cName, old_type: oldEnum, code: oldCode, new_type: newEnum, new_name: schedName, variant: variantCls || "NULL", action: "UPDATED"});
      } else {
        log(`Missing mapping to update: ${cName} -> ${oldCode}`);
      }
    }
    
    // Instabrain
    const ibRes = await client.query('SELECT id FROM carriers WHERE name = $1', ['InstaBrain']);
    let ibId;
    if (ibRes.rows.length === 0) {
      const res = await client.query("INSERT INTO carriers (name) VALUES ('InstaBrain') RETURNING id");
      ibId = res.rows[0].id;
    } else {
      ibId = ibRes.rows[0].id;
    }
    
    for (const [code, enumType, name, variant, lvl, cmp] of instabrain) {
      const chk = await client.query('SELECT id FROM carrier_product_mappings WHERE carrier_id = $1 AND schedule_product_code = $2', [ibId, code]);
      let mId;
      if (chk.rows.length === 0) {
        const { rows } = await client.query(
          'INSERT INTO carrier_product_mappings (carrier_id, crm_product_type, schedule_product_code, schedule_product_name) VALUES ($1,$2,$3,$4) RETURNING id',
          [ibId, enumType, code, name]
        );
        mId = rows[0].id;
        repairLog.push({carrier: 'InstaBrain', old_type: 'N/A', code: code, new_type: enumType, new_name: name, variant: variant || 'NULL', action: "CREATED"});
        
        await client.query(`
          INSERT INTO compensation_schedules (carrier_product_mapping_id, contract_level, agency_comp_percent, min_age, max_age, product_variant, advance_months, effective_start_date)
          VALUES ($1, $2, $3, 0, 150, $4::product_variant_enum, 9, CURRENT_DATE)
        `, [mId, lvl, cmp, variant]);
      }
    }
    
    // Clean legacy rows
    const validCodes = matrix.map(m => m[1]).concat(instabrain.map(i => i[0]));
    
    const legacyMappings = await client.query(`
      SELECT m.id, m.crm_product_type, m.schedule_product_code, c.name as carrier 
      FROM carrier_product_mappings m
      JOIN carriers c ON c.id = m.carrier_id
      WHERE m.schedule_product_code NOT IN (SELECT unnest($1::text[]))
    `, [validCodes]);
    
    const legacyReport = [];
    
    for (let row of legacyMappings.rows) {
      const checkOrphans = await client.query(`
        SELECT count(*) as c FROM policy_commissions 
        WHERE matched_agency_schedule_id IN (
          SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id = $1
        ) OR matched_agent_schedule_id IN (
          SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id = $1
        )
      `, [row.id]);
      
      const isOrphaned = parseInt(checkOrphans.rows[0].c) === 0;
      
      if (isOrphaned) {
        await client.query('DELETE FROM carrier_product_mappings WHERE id = $1', [row.id]);
        legacyReport.push({carrier: row.carrier, code: row.schedule_product_code, type: row.crm_product_type, action: "DELETED", reason: "Fully orphaned, zero commissions tied to it."});
        deletedCount++;
      } else {
        await client.query(`
          UPDATE compensation_schedules SET effective_end_date = CURRENT_DATE 
          WHERE carrier_product_mapping_id = $1 AND effective_end_date IS NULL
        `, [row.id]);
        legacyReport.push({carrier: row.carrier, code: row.schedule_product_code, type: row.crm_product_type, action: "DEACTIVATED", reason: "Has existing dependents; schedules expired to prevent new matching."});
        deactivatedCount++;
      }
    }
    
    // Check for remaining invalid enums
    const verifyValid = await client.query(`
      SELECT m.crm_product_type, m.schedule_product_code, c.name as carrier
      FROM carrier_product_mappings m
      JOIN carriers c ON c.id = m.carrier_id
      WHERE m.crm_product_type NOT IN ('IUL', 'TERM', 'FINAL_EXPENSE', 'ANNUITY', 'WHOLE_LIFE')
    `);
    
    await client.query('COMMIT');
    
    const util = require('fs');
    util.writeFileSync('pass_logs.json', JSON.stringify({
      repairs: repairLog,
      legacy: legacyReport,
      invalid_left: verifyValid.rows,
      deactivations: deactivatedCount,
      deletions: deletedCount
    }, null, 2));
    
    log(`Success! DELETED: ${deletedCount}, DEACTIVATED: ${deactivatedCount}`);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error("FAILED MIGRATION", err);
  } finally {
    client.release();
    pool.end();
  }
}

runPass();
