import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = 'prevent_overlapping_org_contracts'`);
    console.log(res.rows[0].pg_get_functiondef);
    await pool.end();
}
run();
