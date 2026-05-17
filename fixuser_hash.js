const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function fix() {
  const hash = await bcrypt.hash('password123', 10);
  await pool.query("UPDATE users SET password_hash = $1 WHERE email = 'directowner@metacoastinsurance.com'", [hash]);
  console.log('Fixed user hash');
  process.exit(0);
}
fix();
