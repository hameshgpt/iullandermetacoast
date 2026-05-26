import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`SELECT COUNT(*) as count FROM call_import_rows`);
    console.log('Call import rows count:', res.rows[0].count);

    const bRes = await client.query(`SELECT id, status FROM import_batches WHERE type = 'DIALER_CALL_LOG' ORDER BY created_at DESC LIMIT 5`);
    console.log('Call batches:', bRes.rows);

    await client.end();
}
run();
