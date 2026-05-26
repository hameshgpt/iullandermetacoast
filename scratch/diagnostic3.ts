import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`
        SELECT id, first_name, last_name, email, is_active 
        FROM users 
        WHERE first_name || ' ' || last_name ILIKE '%vinny%'
    `);
    console.log('Vinny users:', res.rows);

    await client.end();
}
run();
