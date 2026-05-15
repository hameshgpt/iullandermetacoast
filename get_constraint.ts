import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
const pool = new Pool({
    connectionString: (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, ''),
    ssl: false
});

async function run() {
    const res = await pool.query(`
        SELECT pg_get_constraintdef(c.oid)
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        WHERE t.relname = 'organizations' AND c.conname = 'chk_org_type';
    `);
    console.log(res.rows[0]);
    await pool.end();
}
run();
