import { pool } from './lib/db/pool';
import * as fs from 'fs';

async function migrate() {
    const sql = fs.readFileSync('migrations/029_phase21_job_queue.sql', 'utf8');
    const client = await pool.connect();
    try {
        await client.query(sql);
        console.log('Migration applied!');
    } catch (e) {
        console.error('Migration failed:', e);
    } finally {
        client.release();
        await pool.end();
    }
}
migrate();
