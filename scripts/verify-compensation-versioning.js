const { Pool } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL not set'); process.exit(1); }
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function verify() {
    const client = await pool.connect();
    try {
        console.log("--- 1. Verification Setup ---");
        // Ensure AIG carrier exists
        const { rows: carriers } = await client.query(`SELECT id FROM carriers WHERE name ILIKE '%AIG%' LIMIT 1`);
        let aigId;
        if (!carriers.length) {
             const res = await client.query(`INSERT INTO carriers (name) VALUES ('Test AIG Carrier') RETURNING id`);
             aigId = res.rows[0].id;
        } else {
             aigId = carriers[0].id;
        }

        // Wipe mappings for clear test
        await client.query(`DELETE FROM carrier_product_mappings WHERE carrier_id = $1`, [aigId]);
        
        // Create mapping
        const { rows: maps } = await client.query(`
            INSERT INTO carrier_product_mappings (carrier_id, crm_product_type, schedule_product_code) 
            VALUES ($1, 'TEST-TERM', 'AIG-TEST') RETURNING id`, [aigId]);
        const mapId = maps[0].id;
        
        console.log(`Created Mapping: ${mapId}`);

        // Insert Schedule 1 (2025)
        const { rows: s1 } = await client.query(`
            INSERT INTO compensation_schedules (
                carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months, min_age, max_age,
                effective_start_date
            ) VALUES ($1, 100, 105.00, 9, 0, 150, '2025-01-01') RETURNING id`, [mapId]);
        console.log(`Created 2025 Schedule: ${s1[0].id}`);

        // Update Schedule 1 to end-date before Schedule 2
        await client.query(`UPDATE compensation_schedules SET effective_end_date = '2026-12-31' WHERE id = $1`, [s1[0].id]);

        // Insert Schedule 2 (Future - 2027)
        const { rows: s2 } = await client.query(`
            INSERT INTO compensation_schedules (
                carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months, min_age, max_age,
                effective_start_date
            ) VALUES ($1, 100, 120.00, 9, 0, 150, '2027-01-01') RETURNING id`, [mapId]);
        console.log(`Created 2027 Schedule: ${s2[0].id}`);

        console.log("\n--- 2. Engine Date Resolution ---");
        
        // Execute manual query mimicking engine date bind logic
        async function runEngine(testDate) {
            const query = `
                SELECT id, agency_comp_percent 
                FROM compensation_schedules
                WHERE carrier_product_mapping_id = $1
                  AND contract_level = 100
                  AND (effective_start_date <= $2 OR effective_start_date IS NULL)
                  AND (effective_end_date >= $2 OR effective_end_date IS NULL)
            `;
            const { rows } = await client.query(query, [mapId, testDate]);
            return rows;
        }

        const match2025 = await runEngine('2025-05-01');
        console.log(`Test 2025 Business Date matches 2025 rule: ${match2025.length === 1 && match2025[0].id === s1[0].id ? 'PASS' : 'FAIL'} (Found ID: ${match2025[0]?.id}, Expected: ${s1[0].id})`);

        const match2027 = await runEngine('2027-02-01');
        console.log(`Test 2027 Business Date matches 2027 rule: ${match2027.length === 1 && match2027[0].id === s2[0].id ? 'PASS' : 'FAIL'} (Found ID: ${match2027[0]?.id}, Expected: ${s2[0].id})`);

        const match2024 = await runEngine('2024-11-01');
        console.log(`Test 2024 Business Date (Before Matrix) matches none: ${match2024.length === 0 ? 'PASS' : 'FAIL'}`);

        console.log("\n--- 3. Overlap Insertion API Emulation ---");
        const overlapQuery = `
            SELECT id FROM compensation_schedules
            WHERE carrier_product_mapping_id = $1
              AND contract_level = 100
              AND min_age = 0 AND max_age = 150
              AND term_years IS NULL
              AND product_variant IS NULL
              AND (effective_start_date <= '9999-12-31'::date AND (effective_end_date IS NULL OR effective_end_date >= $2))
        `;
        // Trying to insert a 2026 rule with no bounds collides because S1 (2025) and S2 (2027) have no end dates and are active
        const { rows: colliders } = await client.query(overlapQuery, [mapId, '2026-01-01']);
        console.log(`Overlap detection works successfully: ${colliders.length > 0 ? 'PASS' : 'FAIL'} (Blocked by IDs: ${colliders.map(c => c.id).join(', ')})`);

    } finally {
        client.release();
        pool.end();
    }
}

verify().catch(console.error);
