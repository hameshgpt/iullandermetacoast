import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const res = await client.query(`
        SELECT sa.id, sa.spend_row_id, sa.allocated_amount, sa.paid_media_campaign_mapping_id, sr.spend_date
        FROM spend_allocations sa
        JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
        WHERE allocation_basis = 'DIRECT_MATCH'
        LIMIT 5
    `);
    console.log(res.rows);

    await client.end();
}
run();
