import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        await pool.query(`UPDATE organizations SET is_active = false WHERE name LIKE 'Phase %' OR name = 'Life Republic Agency'`);
        console.log('Deactivated test agencies.');
    } catch(e: any) {
        console.error(e.message);
    }
    await pool.end();
}
run().catch(console.error);
