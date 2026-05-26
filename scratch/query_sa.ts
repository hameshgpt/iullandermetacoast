import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`
        SELECT allocation_basis, COUNT(*) as c, SUM(allocated_amount) as amount 
        FROM spend_allocations 
        GROUP BY allocation_basis
    `);
    console.log(res.rows);

    await client.end();
}
run();
