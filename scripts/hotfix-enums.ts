import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const DB_CONNECTION_STRING = process.env.POSTGRES_URL || process.env.DATABASE_URL;

async function patchEnums() {
    const pool = new Pool({
        connectionString: DB_CONNECTION_STRING,
        ssl: DB_CONNECTION_STRING!.includes('localhost') || DB_CONNECTION_STRING!.includes('127.0.0.1') ? false : { rejectUnauthorized: false }
    });
    const client = await pool.connect();
    try {
        await client.query(`ALTER TYPE system_event_type ADD VALUE IF NOT EXISTS 'SYSTEM_AUTOMATION'`);
        await client.query(`ALTER TYPE system_event_type ADD VALUE IF NOT EXISTS 'ADMIN_OVERRIDE'`);
        await client.query(`ALTER TYPE system_event_type ADD VALUE IF NOT EXISTS 'CANDIDATE_OVERDUE'`);
        console.log('Postgres ENUMs patched cleanly.');
    } catch(e) {
        console.error(e);
    } finally {
        client.release();
        await pool.end();
    }
}

patchEnums();
