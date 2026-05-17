import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    
    const { rows } = await pool.query(`
        SELECT pg_get_functiondef(oid) 
        FROM pg_proc 
        WHERE proname = 'validate_comp_rules_strict'
    `);
    console.log(rows[0].pg_get_functiondef);

    await pool.end();
}
run();
