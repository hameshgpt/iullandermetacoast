import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`SELECT MIN(call_date), MAX(call_date) FROM call_facts`);
    console.log('Call dates:', res.rows[0]);

    await client.end();
}
run();
