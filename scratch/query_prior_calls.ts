import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const cfRes = await client.query('SELECT COUNT(*) FROM call_facts');
    const csaRes = await client.query('SELECT COUNT(*) FROM call_spend_allocations');
    const cirRes = await client.query('SELECT COUNT(*) FROM call_import_rows');
    const batchRes = await client.query('SELECT COUNT(*) FROM call_import_batches');
    const batches = await client.query('SELECT id, status, date_min, original_filename FROM call_import_batches');
    
    console.log('call_facts:', cfRes.rows[0].count);
    console.log('call_spend_allocations:', csaRes.rows[0].count);
    console.log('call_import_rows:', cirRes.rows[0].count);
    console.log('call_import_batches:', batchRes.rows[0].count);
    console.log('Batches:', batches.rows);

    await client.end();
}
run();
