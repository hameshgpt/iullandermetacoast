import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`
        SELECT SUM(calls) as total_calls, SUM(spend_amount) as total_spend
        FROM paid_media_spend_rows
    `);
    console.log('Spend rows total:', res.rows[0]);

    await client.end();
}
run();
