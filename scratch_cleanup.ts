import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        await pool.query(`DELETE FROM users WHERE email IN ('owner_a@test.com', 'mgr_a@test.com', 'agent_a@test.com', 'agent_b@test.com')`);
        console.log("Cleanup done.");
    } catch(e) { console.error(e) }
    await pool.end();
}
run();
