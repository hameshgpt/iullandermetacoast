const { Pool } = require('pg');
require('dotenv').config({ path: process.env.ENV_FILE || '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const data = `carrier,product_name,contract_145,contract_140
Aetna,Whole Life,,144
Americo,HMS 125,145,140
Americo,Eagle Premier,135,135
Corebridge,GIWL,,80
Corebridge,SIWL,,132
Ethos,LGA Prime,120,117.5
Ethos,TruStage TAWL,120,120
Ethos,TruStage SITL,120,115
Ethos,TruStage GAWL,30,27.5
Ethos,Ameritas IUL,125,120
Ethos,Ameritas SI Term,120,117.5
Ethos,JH ROP,145,145
InstaBrain,Life Term,130,125
InstaBrain,Senior Life Term/WL,90,85
InstaBrain,Final Expense WL,128,125
InstaBrain,Guaranteed Issue WL,73,70
InstaBrain,Accidental,90,85
NLG,Universal Life,,110
Mutual of Omaha,Term Life Express,145,140
Mutual of Omaha,Final Expense,125,125
Mutual of Omaha,IUL,125,125
Mutual of Omaha,Children's Whole Life,100,100
Mutual of Omaha,IULE,130,130
Mutual of Omaha,Term Life Answers,110,110
Mutual of Omaha,Accidental Death,130,130
Transamerica,FE,140,140
Transamerica,UL,120,120`;

async function seed() {
    const lines = data.split('\n').slice(1);
    
    for (const line of lines) {
        if (!line.trim()) continue;
        const [carrierName, productName, c145, c140] = line.split(',');
        
        let carrierId;
        const { rows: cRows } = await pool.query('SELECT id FROM carriers WHERE name = $1', [carrierName]);
        if (cRows.length > 0) {
            carrierId = cRows[0].id;
        } else {
            console.log(`Inserting Carrier: ${carrierName}`);
            const { rows } = await pool.query(
                `INSERT INTO carriers (name, advanceable_months, default_agent_commission_rate, agency_commission_rate) 
                 VALUES ($1, 9, 100, 140) RETURNING id`,
                [carrierName]
            );
            carrierId = rows[0].id;
        }

        let mappingId;
        const crmProductType = productName.toUpperCase().replace(/[^A-Z0-9]/g, '_');
        const { rows: mRows } = await pool.query(
            'SELECT id FROM carrier_product_mappings WHERE carrier_id = $1 AND crm_product_type = $2',
            [carrierId, crmProductType]
        );
        
        if (mRows.length > 0) {
            mappingId = mRows[0].id;
        } else {
            console.log(`  Inserting Mapping: ${carrierName} -> ${productName} (${crmProductType})`);
            const { rows } = await pool.query(
                `INSERT INTO carrier_product_mappings (carrier_id, crm_product_type, schedule_product_code)
                 VALUES ($1, $2, $3) RETURNING id`,
                [carrierId, crmProductType, productName]
            );
            mappingId = rows[0].id;
        }

        async function upsertSchedule(contractLevel, compPercent) {
            if (!compPercent || compPercent === '') return;
            
            const { rows: sRows } = await pool.query(
                `SELECT id FROM compensation_schedules 
                 WHERE carrier_product_mapping_id = $1 
                 AND contract_level = $2 
                 AND effective_end_date IS NULL
                 AND min_age = 0 AND max_age = 150 AND term_years IS NULL AND product_variant IS NULL`,
                [mappingId, contractLevel]
            );

            if (sRows.length === 0) {
                console.log(`    Inserting Schedule Array: Level ${contractLevel} -> ${compPercent}%`);
                await pool.query(
                    `INSERT INTO compensation_schedules (
                        carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months,
                        min_age, max_age, term_years, product_variant, effective_start_date
                    ) VALUES ($1, $2, $3, $4, 0, 150, NULL, NULL, CURRENT_DATE)`,
                    [mappingId, contractLevel, parseFloat(compPercent), 9]
                );
            }
        }

        await upsertSchedule(145, c145);
        await upsertSchedule(140, c140);
    }
    
    console.log('\nSeed Complete. Validating outputs...');
    const result = await pool.query('SELECT COUNT(*) as c FROM carriers');
    const mRes = await pool.query('SELECT COUNT(*) as c FROM carrier_product_mappings');
    const sRes = await pool.query('SELECT COUNT(*) as c FROM compensation_schedules');
    console.log(`\nFINAL DATABASE STATS:`);
    console.log(`- Carriers Formally Loaded: ${result.rows[0].c}`);
    console.log(`- Product Mappings Bound: ${mRes.rows[0].c}`);
    console.log(`- Isolated Schedule Logic Rows Inserted: ${sRes.rows[0].c}`);

    console.log("\nProof of Absence Test:");
    const fng = await pool.query("SELECT * FROM carriers WHERE name = 'F&G'");
    console.log(`- F&G Carrier mistakenly found? ${fng.rows.length > 0 ? 'WARNING YES' : 'SUCCESS NO (Remains omitted)'}`);

    process.exit(0);
}

seed().catch(err => {
    console.error(err);
    process.exit(1);
});
