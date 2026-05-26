import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        const res = await pool.query(`
            SELECT 
                campaign_name, 
                ad_group_name, 
                COUNT(*) as count, 
                SUM(spend_amount::numeric) as total_spend
            FROM paid_media_spend_rows
            GROUP BY campaign_name, ad_group_name
            ORDER BY total_spend DESC;
        `);
        console.log(JSON.stringify(res.rows, null, 2));
    } finally {
        await pool.end();
    }
}
run().catch(console.error);
