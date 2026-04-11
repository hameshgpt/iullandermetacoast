require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');
const fs = require('fs');

(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const res = await client.query(`
    select c.name as carrier, m.crm_product_type as product, s.contract_level, s.agency_comp_percent, s.product_variant, s.advance_months
    from carriers c
    join carrier_product_mappings m on c.id = m.carrier_id
    left join compensation_schedules s on m.id = s.carrier_product_mapping_id
    order by c.name, m.crm_product_type, s.agency_comp_percent DESC
  `);
  fs.writeFileSync('db_dump_clean.json', JSON.stringify(res.rows, null, 2));
  client.end();
})().catch(console.error);
