import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL?.trim().replace(/^"|"$/g, ''),
    ssl: { rejectUnauthorized: false }
});

async function run() {
    try {
        const sql = fs.readFileSync(path.join(process.cwd(), 'migrations/058_agency_cpa_attribution.sql'), 'utf8');
        await pool.query(sql);
        console.log('Migration 058 applied successfully.');
    } catch (e) {
        console.error('Migration error:', e);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

run();
