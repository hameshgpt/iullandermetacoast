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
    console.log("=== CHECKING ALLOCATION COUNTS ===");
    const allocationsRes = await client.query(`
      SELECT allocation_basis, COUNT(*)::int as count, SUM(allocated_amount::numeric)::float as total_spend
      FROM spend_allocations
      GROUP BY allocation_basis
    `);
    console.log("Spend allocations:", JSON.stringify(allocationsRes.rows, null, 2));

    console.log("\n=== CHECKING ACTIVE CAMPAIGN MAPPINGS ===");
    const mappingsRes = await client.query(`
      SELECT id, campaign_name, carrier, carrier_id, allocation_mode, status, mapping_match_type, mapping_confidence
      FROM paid_media_campaign_mappings
      WHERE status = 'ACTIVE'
    `);
    console.log("Active campaign mappings count:", mappingsRes.rows.length);
    console.log("Mappings list:", JSON.stringify(mappingsRes.rows.map(r => ({
      campaign_name: r.campaign_name,
      carrier: r.carrier,
      carrier_id: r.carrier_id,
      mapping_match_type: r.mapping_match_type
    })), null, 2));

    console.log("\n=== DETAILS OF AMERICAN INCOME LIFE MAPPINGS AND SPEND ROWS ===");
    const ailSpendRows = await client.query(`
      SELECT id, campaign_name, source_campaign_id, source_ad_group_id, spend_date, spend_amount
      FROM paid_media_spend_rows
      WHERE campaign_name LIKE '%American Income Life%'
    `);
    console.log(`American Income Life spend rows count: ${ailSpendRows.rows.length}`);
    console.log("Spend rows list:", JSON.stringify(ailSpendRows.rows, null, 2));

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
