const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env.production.local' });
async function r() {
 const pool = new Pool({ connectionString: process.env.DATABASE_URL });
 const res = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'");
 console.log(res.rows.map(r=>r.column_name).join(', '));
 process.exit(0);
}
r();
