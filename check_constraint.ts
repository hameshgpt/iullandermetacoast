import { pool } from './lib/db/pool';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    try {
        const res = await pool.query("SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'job_queue_job_type_check'");
        console.log(res.rows[0]);
    } finally {
        pool.end();
    }
}
run();
