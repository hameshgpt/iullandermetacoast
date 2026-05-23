import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const ADS_WEBHOOK_SECRET = process.env.ADS_WEBHOOK_SECRET;

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== CHECK 6: DEDUPLICATION / IDEMPOTENCY TEST ===");

    // 1. Fetch an existing row to use as payload reference
    const refRes = await client.query(`
      SELECT spend_date, spend_amount, calls, source_campaign_id, source_ad_group_id, campaign_name, ad_group_name, source_account_id
      FROM paid_media_spend_rows
      WHERE source_platform = 'GOOGLE_ADS_WEBHOOK'
      LIMIT 1
    `);

    if (refRes.rows.length === 0) {
      console.log("Error: No existing stable spend rows found in the database. Cannot run dedupe test.");
      return;
    }

    const ref = refRes.rows[0];
    const spend_date_str = new Date(ref.spend_date).toISOString().split('T')[0];
    console.log("Reference Row to duplicate:");
    console.log(`- Campaign: ${ref.campaign_name} (${ref.source_campaign_id})`);
    console.log(`- Ad Group: ${ref.ad_group_name} (${ref.source_ad_group_id})`);
    console.log(`- Date: ${spend_date_str}`);
    console.log(`- Spend: $${ref.spend_amount}`);

    // Create the payload matching the webhook schema (webhookFactSchema)
    const payload = [{
      google_customer_id: ref.source_account_id || '1208693739',
      campaign_id: ref.source_campaign_id,
      campaign_name: ref.campaign_name,
      ad_group_id: ref.source_ad_group_id,
      ad_group_name: ref.ad_group_name,
      keyword_id: 'UNSPECIFIED',
      spend_attributed: parseFloat(ref.spend_amount),
      calls_attributed: ref.calls || 0,
      qualified_calls_attributed: 0,
      leads_attributed: 0,
      sold_deals_attributed: 0,
      attribution_date: spend_date_str,
      landing_url: 'https://example.com'
    }];

    // Helper to count rows & spend in database for this specific campaign & date
    const checkDb = async () => {
      const rowsRes = await client.query(`
        SELECT COUNT(*) as count, SUM(spend_amount::numeric) as spend
        FROM paid_media_spend_rows
        WHERE source_platform = 'GOOGLE_ADS_WEBHOOK'
        AND spend_date = $1
        AND source_campaign_id = $2
        AND source_ad_group_id = $3
      `, [spend_date_str, ref.source_campaign_id, ref.source_ad_group_id]);

      const allocsRes = await client.query(`
        SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend
        FROM spend_allocations sa
        JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
        WHERE sr.source_platform = 'GOOGLE_ADS_WEBHOOK'
        AND sr.spend_date = $1
        AND sr.source_campaign_id = $2
        AND sr.source_ad_group_id = $3
      `, [spend_date_str, ref.source_campaign_id, ref.source_ad_group_id]);

      return {
        rows: parseInt(rowsRes.rows[0].count, 10),
        rowsSpend: parseFloat(rowsRes.rows[0].spend || '0'),
        allocs: parseInt(allocsRes.rows[0].count, 10),
        allocsSpend: parseFloat(allocsRes.rows[0].spend || '0')
      };
    };

    const before = await checkDb();
    console.log(`\nBefore webhook calls:`);
    console.log(`- Rows count: ${before.rows}, spend sum: $${before.rowsSpend}`);
    console.log(`- Allocations count: ${before.allocs}, spend sum: $${before.allocsSpend}`);

    // POST to webhook endpoint
    const postWebhook = async (runNum: number) => {
      console.log(`\nSending payload - Run #${runNum}...`);
      const response = await fetch('http://localhost:3000/api/webhooks/google-ads/stable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ADS_WEBHOOK_SECRET}`
        },
        body: JSON.stringify(payload)
      });
      const text = await response.text();
      console.log(`Status: ${response.status}`);
      console.log(`Body (first 1000 chars):`, text.substring(0, 1000));
      try {
        const data = JSON.parse(text);
        return data;
      } catch (err) {
        console.log("Failed to parse JSON response");
        return null;
      }
    };

    // Run 1 (Simulated Rerun 1)
    await postWebhook(1);
    const after1 = await checkDb();
    console.log(`After Run #1:`);
    console.log(`- Rows count: ${after1.rows} (Expect: 1), spend sum: $${after1.rowsSpend} (Expect: $${parseFloat(ref.spend_amount)})`);
    console.log(`- Allocations count: ${after1.allocs} (Expect: 1), spend sum: $${after1.allocsSpend} (Expect: $${parseFloat(ref.spend_amount)})`);

    // Run 2 (Simulated Rerun 2)
    await postWebhook(2);
    const after2 = await checkDb();
    console.log(`After Run #2:`);
    console.log(`- Rows count: ${after2.rows} (Expect: 1), spend sum: $${after2.rowsSpend} (Expect: $${parseFloat(ref.spend_amount)})`);
    console.log(`- Allocations count: ${after2.allocs} (Expect: 1), spend sum: $${after2.allocsSpend} (Expect: $${parseFloat(ref.spend_amount)})`);

    const duplicateRows = after2.rows - 1;
    const duplicateAllocations = after2.allocs - 1;
    console.log(`\nResults:`);
    console.log(`- Duplicate rows created: ${duplicateRows} (Expect: 0)`);
    console.log(`- Duplicate allocations created: ${duplicateAllocations} (Expect: 0)`);
    console.log(`- Total spend doubled: ${after2.rowsSpend > parseFloat(ref.spend_amount) ? 'YES ❌' : 'NO ✅'}`);
    
    if (duplicateRows === 0 && duplicateAllocations === 0 && after2.rowsSpend === parseFloat(ref.spend_amount)) {
      console.log("SUCCESS: Webhook idempotency and deduplication is fully verified!");
    } else {
      console.log("FAILURE: Webhook has duplicates.");
    }

  } catch (error) {
    console.error("Dedupe test failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
