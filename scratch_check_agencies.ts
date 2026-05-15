import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const { rows } = await pool.query(`SELECT id, name, is_active FROM organizations WHERE name LIKE 'DELETED_%' OR name LIKE 'Phase 53%' OR name LIKE 'Phase 54%'`);
    console.log(rows);
    await pool.query(`DELETE FROM organizations WHERE name LIKE 'DELETED_%' OR name LIKE 'Phase 53%' OR name LIKE 'Phase 54%'`);
    console.log('Deleted proof agencies.');
    await pool.end();
}
run().catch(console.error);
