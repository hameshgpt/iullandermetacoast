import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const res = await pool.query(`SELECT enumlabel FROM pg_enum JOIN pg_type ON pg_enum.enumtypid = pg_type.oid WHERE pg_type.typname = 'user_status';`);
    console.log(res.rows.map(r => r.enumlabel).join(', '));
    await pool.end();
}
run();
