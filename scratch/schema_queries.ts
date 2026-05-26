import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const tables = ['call_import_rows', 'call_facts', 'spend_allocations'];
    for (const table of tables) {
        console.log(`\n--- ${table} ---`);
        const res = await client.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = $1
            ORDER BY ordinal_position
        `, [table]);
        console.log(res.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));
    }
    await client.end();
}
run();
