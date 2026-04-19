const { sql } = require('@vercel/postgres');
const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.production.local' });

async function run() {
  try {
    const { rows } = await sql`
      SELECT 
        c.name as carrier, 
        m.crm_product_type, 
        m.schedule_product_code, 
        m.schedule_product_name,
        s.contract_level,
        s.agency_comp_percent,
        s.product_variant,
        s.min_age,
        s.max_age
      FROM carrier_product_mappings m
      JOIN carriers c ON c.id = m.carrier_id
      LEFT JOIN compensation_schedules s ON s.carrier_product_mapping_id = m.id
      ORDER BY c.name, m.crm_product_type, s.contract_level DESC
    `;
    console.log(JSON.stringify(rows, null, 2));
  } catch (err) {
    console.error(err);
  }
}
run();
