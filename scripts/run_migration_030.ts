import fs from 'fs';
import path from 'path';
import { pool } from '../lib/db/pool';

async function main() {
    console.log('Running Migration 030...');
    const sql = fs.readFileSync(path.join(process.cwd(), 'migrations/030_phase22_carrier_intake.sql'), 'utf8');
    
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        console.log('✅ Migration 030 applied successfully.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration 030 failed:', err);
        process.exit(1);
    } finally {
        client.release();
        pool.end();
    }
}

main();
