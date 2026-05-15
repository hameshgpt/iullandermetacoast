import { pool } from './lib/db/pool';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    try {
        const res = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'disbursements'");
        console.log(res.rows.map(r => r.column_name));
    } finally {
        pool.end();
    }
}
run();
