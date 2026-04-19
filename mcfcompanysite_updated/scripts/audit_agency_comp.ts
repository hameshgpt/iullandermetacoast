import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  const res = await pool.query(`
    SELECT c.name as carrier_name, m.crm_product_type, s.contract_level, s.agency_comp_percent
    FROM carriers c
    JOIN carrier_product_mappings m ON c.id = m.carrier_id
    JOIN compensation_schedules s ON m.id = s.carrier_product_mapping_id
    WHERE s.contract_level = '145'
    ORDER BY c.name, m.crm_product_type;
  `);

  console.table(res.rows);
  await pool.end();
}

run().catch(console.error);
