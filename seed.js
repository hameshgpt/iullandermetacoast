const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function seed() {
  const { rows } = await pool.query("SELECT o.id as org_id, u.id as user_id FROM organizations o JOIN organization_memberships om ON o.id = om.organization_id JOIN users u ON u.id = om.user_id WHERE o.org_type = 'DOWNLINE_AGENCY' LIMIT 1");
  if (rows.length > 0) {
    await pool.query("UPDATE organizations SET name = 'Meta Coast Direct' WHERE id = $1", [rows[0].org_id]);
    await pool.query("UPDATE users SET email = 'directowner@metacoastinsurance.com' WHERE id = $1", [rows[0].user_id]);
    console.log('Restored agency');
  } else {
    console.log('None found');
  }
  process.exit(0);
}
seed();
