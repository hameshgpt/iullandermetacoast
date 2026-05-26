import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    try {
        const campaignId = '23746853886';
        console.log(`Checking unallocated rows for campaign ${campaignId}...`);
        const res = await client.query(`
            SELECT sa.id, sa.allocated_amount, sa.allocation_basis, sr.source_campaign_id
            FROM spend_allocations sa
            JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
            WHERE sr.source_campaign_id = $1
        `, [campaignId]);
        console.log(`Found ${res.rows.length} rows:`);
        console.log(res.rows);
    } finally {
        client.release();
        await pool.end();
    }
}

run().catch(console.error);
