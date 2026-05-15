import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT pg_get_triggerdef(oid) FROM pg_trigger WHERE tgrelid = 'organization_user_comp_rules'::regclass`);
    console.log(res.rows.map(r => r.pg_get_triggerdef).join('\n'));
    await pool.end();
}
run();
