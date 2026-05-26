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
        console.log("=== IDENTIFYING THE 3 REMAINING UNALLOCATED ROWS ===");
        const res = await client.query(`
            SELECT 
                sr.source_campaign_id as campaign_id,
                sr.campaign_name,
                sr.source_ad_group_id as ad_group_id,
                sr.ad_group_name,
                sr.spend_date,
                sa.allocated_amount as spend_amount,
                sa.allocation_basis
            FROM spend_allocations sa
            JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
            WHERE sa.allocation_basis = 'UNALLOCATED'
            ORDER BY sr.spend_date DESC
        `);
        console.log(JSON.stringify(res.rows, null, 2));
    } finally {
        client.release();
        await pool.end();
    }
}

run().catch(console.error);
