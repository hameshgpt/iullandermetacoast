import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT prosrc FROM pg_proc WHERE proname = 'validate_comp_rules_strict'`);
    const src = res.rows[0].prosrc;
    console.log("CONTAINS user_permissions?", src.includes('user_permissions'));
    const start = src.indexOf('created_by_user_id IS NOT NULL');
    console.log(src.substring(start - 50, start + 500));
    await pool.end();
}
run();
