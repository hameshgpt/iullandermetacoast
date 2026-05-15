import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'audit_logs'`);
    console.log(res.rows.map(r => r.column_name).join(', '));
    await pool.end();
}
run();
