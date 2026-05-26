import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`SELECT COUNT(*) as count FROM call_facts`);
    console.log('Call facts count:', res.rows[0].count);

    const qRes = await client.query(`SELECT COUNT(*) as count FROM call_facts WHERE is_qualified_unique = true`);
    console.log('Qualified calls count:', qRes.rows[0].count);

    const sRes = await client.query(`SELECT SUM(calls) as sum_calls FROM paid_media_spend_rows`);
    console.log('Spend row calls:', sRes.rows[0].sum_calls);

    await client.end();
}
run();
