const fs = require('fs');
import { pool } from './lib/db/pool';
const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });

async function run() {
    const file = process.argv[2];
    const sql = fs.readFileSync(file, 'utf8');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        console.log(`Successfully applied ${file}`);
    } catch(e) {
        await client.query('ROLLBACK');
        console.error('Migration failed:', e);
    } finally {
        client.release();
        pool.end();
    }
}
run();
