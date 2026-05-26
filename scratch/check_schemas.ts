import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    async function checkTable(tableName) {
        const res = await client.query(`
            SELECT column_name, is_nullable, data_type 
            FROM information_schema.columns 
            WHERE table_name = $1
        `, [tableName]);
        console.log(`\nTable: ${tableName}`);
        console.log(res.rows.map(r => `${r.column_name} (${r.data_type}) - Nullable: ${r.is_nullable}`).join('\n'));
    }

    await checkTable('clients');
    await checkTable('applications');
    await checkTable('policies');

    await client.end();
}
run();
