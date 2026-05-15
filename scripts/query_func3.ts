import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT prosrc FROM pg_proc WHERE proname = 'validate_comp_rules_strict'`);
    console.log(res.rows[0].prosrc.substring(0, 1000));
    await pool.end();
}
run();
