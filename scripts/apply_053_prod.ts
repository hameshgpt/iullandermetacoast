import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL?.trim().replace(/^"|"$/g, ''),
    ssl: true
});

async function run() {
    try {
        const sql = fs.readFileSync(path.join(process.cwd(), 'migrations/053_ffl_comp_grid.sql'), 'utf8');
        await pool.query(sql);
        console.log('Migration 053 applied successfully to production.');
    } catch (e) {
        console.error('Migration error:', e);
    } finally {
        await pool.end();
    }
}

run();
