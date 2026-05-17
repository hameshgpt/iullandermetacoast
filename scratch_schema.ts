import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    
    const { rows } = await pool.query(`SELECT id, name, org_type FROM organizations WHERE org_type = 'MASTER_AGENCY'`);
    console.log(rows);

    await pool.end();
}
run();
