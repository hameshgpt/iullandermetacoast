const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const url = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: url });
async function updateAdmin() {
    console.log('Starting password update for admin@mcf.local');
    const hash = await bcrypt.hash('StandardPass2026!', 10);
    const result = await pool.query("UPDATE users SET password_hash = $1 WHERE email = 'admin@mcf.local' RETURNING id", [hash]);
    console.log('Password updated for user ID:', result.rows[0]?.id);
    pool.end();
}
updateAdmin().catch(console.error);
