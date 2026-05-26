import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
    const poolClient = await pool.connect();
    try {
        console.log("Updating one Bankers Life spend row to include a real carrier DID inventory landing URL...");
        
        // Find one Bankers Life spend row
        const rowRes = await poolClient.query(`
            SELECT id, metadata 
            FROM paid_media_spend_rows 
            WHERE campaign_name = 'Bankers Life - Search - Exact' 
            LIMIT 1
        `);

        if (rowRes.rows.length > 0) {
            const rowId = rowRes.rows[0].id;
            const metadata = rowRes.rows[0].metadata || {};
            metadata.landing_url = 'https://www.mypolicyhelpdesk.com/bankers-life';

            await poolClient.query(`
                UPDATE paid_media_spend_rows 
                SET metadata = $1 
                WHERE id = $2
            `, [JSON.stringify(metadata), rowId]);

            console.log(`Updated Bankers Life spend row ${rowId} metadata to include landing_url.`);
        } else {
            console.log("No Bankers Life spend row found!");
        }

    } finally {
        poolClient.release();
        await pool.end();
    }
}

run().catch(console.error);
