import fs from 'fs';
import path from 'path';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { pool } from '../lib/db/pool';

async function main() {
    console.log('Running Migration 031...');
    const sql = fs.readFileSync(path.join(process.cwd(), 'migrations/031_phase24_payout_ops.sql'), 'utf8');
    
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        console.log('✅ Migration 031 applied successfully.');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Migration 031 failed:', err);
        process.exit(1);
    } finally {
        client.release();
        pool.end();
    }
}

main();
