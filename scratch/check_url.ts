import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        const res = await pool.query(`
            SELECT campaign_name, ad_group_name, metadata
            FROM paid_media_spend_rows
            WHERE metadata->>'landing_url' IS NOT NULL OR metadata->>'did_number' IS NOT NULL;
        `);
        console.log(JSON.stringify(res.rows, null, 2));
    } finally {
        await pool.end();
    }
}
run().catch(console.error);
