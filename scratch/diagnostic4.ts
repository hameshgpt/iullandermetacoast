import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`
        SELECT a.id, a.agent_id 
        FROM applications a 
        JOIN users u ON a.agent_id = u.id
        WHERE u.first_name || ' ' || u.last_name ILIKE '%vinny%'
    `);
    console.log('Vinny applications:', res.rows);

    await client.end();
}
run();
