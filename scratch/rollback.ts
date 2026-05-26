import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const batchId = 'b0842d3e-79d1-403f-952b-4ffa3f6c7e47';

    await client.query(`DELETE FROM policies WHERE import_batch_id = $1`, [batchId]);
    await client.query(`DELETE FROM applications WHERE import_batch_id = $1`, [batchId]);
    await client.query(`DELETE FROM clients WHERE import_batch_id = $1`, [batchId]);
    await client.query(`DELETE FROM sold_import_rows WHERE batch_id = $1`, [batchId]);
    await client.query(`DELETE FROM sold_import_batches WHERE id = $1`, [batchId]);

    console.log('Rolled back');
    await client.end();
}
run();
