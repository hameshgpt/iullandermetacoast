const { Pool } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function run() {
  const { rows } = await pool.query("SELECT id, email, role, status, password_hash FROM users WHERE email = 'admin@metacoastfinancial.com'");
  console.log(rows);
  await pool.end();
}
run().catch(console.error);
