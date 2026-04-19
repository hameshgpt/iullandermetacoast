const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require'
});

async function run() {
  const { rows } = await pool.query("SELECT id, email, role, status, password_hash FROM users WHERE email = 'admin@metacoastfinancial.com'");
  console.log(rows);
  await pool.end();
}
run().catch(console.error);
