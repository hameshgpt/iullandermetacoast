const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function check() {
  const { rows } = await pool.query("SELECT * FROM organization_contracts WHERE organization_id = '8346c555-91c2-44f9-b5af-806d84be990a'");
  console.log(rows);
  process.exit(0);
}
check();
