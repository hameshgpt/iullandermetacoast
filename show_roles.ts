import { pool } from './lib/db/pool';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    try {
        const res = await pool.query("SELECT enum_range(NULL::role_type)");
        console.log(res.rows[0]);
    } finally {
        pool.end();
    }
}
run();
