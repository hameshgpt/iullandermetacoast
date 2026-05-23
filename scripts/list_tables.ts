import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
const pool = new Pool({
  connectionString: process.env.DATABASE_URL?.trim().replace(/^"|"$/g, ''),
  ssl: { rejectUnauthorized: false }
});
async function run() {
    const res = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    console.log(res.rows.map(r => r.table_name).join(', '));
    process.exit(0);
}
run();
