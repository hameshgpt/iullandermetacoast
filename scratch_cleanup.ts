import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        await pool.query(`UPDATE organizations SET owner_user_id = NULL WHERE name = 'Privacy Test Agency'`);
        await pool.query(`DELETE FROM users WHERE email IN ('owner_priv@test.com', 'mgr_priv@test.com', 'agent_priv@test.com')`);
        await pool.query(`DELETE FROM organizations WHERE name = 'Privacy Test Agency'`);
        console.log('Cleaned up privacy test data.');
    } catch(e: any) {
        console.error(e.message);
    }
    await pool.end();
}
run().catch(console.error);
