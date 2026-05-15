import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';

require('dotenv').config({ path: '.env.local' });

async function applyMigration() {
    const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
    const pool = new Pool({
        connectionString,
        ssl: false
    });

    const client = await pool.connect();
    try {
        console.log('Applying migration 053...');
        const sql = fs.readFileSync(path.join(__dirname, 'migrations', '053_ffl_comp_grid.sql'), 'utf-8');
        await client.query(sql);
        console.log('Migration applied successfully.');
    } catch (e) {
        console.error('Failed to apply migration:', e);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

applyMigration();
