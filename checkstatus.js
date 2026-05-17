const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function check() {
  const { rows } = await pool.query("SELECT id, email, status, is_active FROM users WHERE email = 'directowner@metacoastinsurance.com'");
  console.log(rows);
  process.exit(0);
}
check();
