import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        const { rows } = await pool.query(`SELECT pg_get_functiondef('validate_comp_rules_strict'::regproc);`);
        console.log(rows[0].pg_get_functiondef);
    } catch(e) {}
    await pool.end();
}
run();
