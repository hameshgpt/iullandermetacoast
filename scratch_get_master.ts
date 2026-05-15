import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        const res = await pool.query(`SELECT id, name FROM organizations WHERE org_type = 'MASTER_AGENCY'`);
        console.log(res.rows);
    } catch(e: any) {
        console.error(e.message);
    }
    await pool.end();
}
run().catch(console.error);
