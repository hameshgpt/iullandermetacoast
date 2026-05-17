const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function seed() {
  const hqId = '11111111-1111-1111-1111-111111111111';
  
  // First, delete old ones
  await pool.query('DELETE FROM organization_contracts WHERE organization_id = $1', [hqId]);
  
  // Insert all from ffl_comp_grid mapping carrier_name to carriers table id
  await pool.query(`
    INSERT INTO organization_contracts (
      organization_id, carrier_id, carrier_product_name, product_type, top_contract_percent, allowed_agency_retention_percent, is_active, effective_start_date
    )
    SELECT
      $1,
      c.id,
      g.carrier_product_name,
      g.coverage_family,
      MAX(g.payout_percent),
      0,
      true,
      '2026-01-01'
    FROM ffl_comp_grid g
    JOIN carriers c ON c.name = g.carrier_name
    WHERE g.is_active = true
    GROUP BY c.id, g.carrier_product_name, g.coverage_family
  `, [hqId]);
  console.log('Seeded HQ contracts');
  process.exit(0);
}
seed();
