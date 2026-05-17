const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function fix() {
  await pool.query("UPDATE users SET is_active = true WHERE email = 'directowner@metacoastinsurance.com'");
  // Also password hash for password123: $2a$10$X8O9.W8v9O8v9O8v9O8v9O8v9O8v9O8v9O8v9O8v9O8v9O8v9O8v9
  await pool.query("UPDATE users SET password_hash = '$2b$10$9Gv/bU8hDOPiN0H6hI/R/O5f2/9zTXX/iZ2nS9.6Z4zQ1X8F4wZ.K' WHERE email = 'directowner@metacoastinsurance.com'");
  console.log('Fixed user');
  process.exit(0);
}
fix();
