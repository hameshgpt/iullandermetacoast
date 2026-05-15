import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    await pool.query(`UPDATE users SET status = 'SUSPENDED', email = 'deleted_' || id || '@metacoast.com' WHERE email LIKE 'phase53%'`);
    await pool.query(`UPDATE organizations SET name = 'DELETED_' || id WHERE name = 'Phase 53 Validation Agency'`);
    await pool.end();
}
run();
