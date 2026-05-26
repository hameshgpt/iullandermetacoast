import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        console.log('--- spend_allocations total count ---');
        const countRes = await pool.query(`SELECT COUNT(*) as count FROM spend_allocations`);
        console.log(countRes.rows[0]);

        console.log('--- spend_allocations allocation_basis count ---');
        const basisRes = await pool.query(`SELECT allocation_basis, COUNT(*) as count, SUM(allocated_amount::numeric) as total_spend FROM spend_allocations GROUP BY allocation_basis`);
        console.log(basisRes.rows);

        console.log('--- paid_media_spend_rows sample metadata ---');
        const metaRes = await pool.query(`
            SELECT campaign_name, ad_group_name, metadata
            FROM paid_media_spend_rows
            LIMIT 5;
        `);
        console.log(JSON.stringify(metaRes.rows, null, 2));

        console.log('--- count of did_number and landing_url in metadata ---');
        const countMetaRes = await pool.query(`
            SELECT 
                COUNT(*) as total_rows,
                COUNT(NULLIF(metadata->>'did_number', '')) as did_count,
                COUNT(NULLIF(metadata->>'landing_url', '')) as url_count,
                COUNT(NULLIF(metadata->>'did_label', '')) as label_count
            FROM paid_media_spend_rows;
        `);
        console.log(countMetaRes.rows[0]);

        console.log('--- carrier_did_inventory rows ---');
        const inventoryRes = await pool.query(`SELECT COUNT(*) as count FROM carrier_did_inventory`);
        console.log(inventoryRes.rows[0]);

        console.log('--- active mappings ---');
        const mappingsRes = await pool.query(`SELECT COUNT(*) as count FROM paid_media_campaign_mappings WHERE status = 'ACTIVE'`);
        console.log(mappingsRes.rows[0]);

    } finally {
        await pool.end();
    }
}
run().catch(console.error);
