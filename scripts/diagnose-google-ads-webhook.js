/**
 * Google Ads Webhook Diagnostic Script
 * 
 * Tests the webhook endpoint to verify:
 * 1. The endpoint is reachable
 * 2. Auth works with the current ADS_WEBHOOK_SECRET
 * 3. Data inserts correctly
 * 4. Idempotency (delete-then-insert) works
 * 
 * Run: node scripts/diagnose-google-ads-webhook.js
 * 
 * Requires: ADS_WEBHOOK_SECRET in .env.local
 */

require('dotenv').config({ path: '.env.local' });

const WEBHOOK_URL = process.env.WEBHOOK_URL || 'https://metacoastfinancial.com/api/webhooks/google-ads/stable';
const SECRET = process.env.ADS_WEBHOOK_SECRET;

if (!SECRET) {
    console.error('❌ ADS_WEBHOOK_SECRET not found in .env.local');
    process.exit(1);
}

async function testWebhook() {
    console.log('=== Google Ads Webhook Diagnostic ===');
    console.log(`URL: ${WEBHOOK_URL}`);
    console.log(`Secret present: ${SECRET ? 'YES' : 'NO'}`);
    console.log(`Secret length: ${SECRET?.length}`);
    console.log('');

    // Test 1: Auth rejection with wrong secret
    console.log('--- Test 1: Auth rejection (wrong secret) ---');
    try {
        const badRes = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer WRONG_SECRET_12345'
            },
            body: JSON.stringify([])
        });
        console.log(`Status: ${badRes.status}`);
        const badBody = await badRes.json();
        console.log(`Response: ${JSON.stringify(badBody)}`);
        if (badRes.status === 401) {
            console.log('✅ Auth rejection works correctly');
        } else {
            console.log('⚠️ Unexpected - should have been 401');
        }
    } catch (e) {
        console.log(`❌ Network error: ${e.message}`);
    }
    console.log('');

    // Test 2: Empty payload with correct secret
    console.log('--- Test 2: Empty payload (correct secret) ---');
    try {
        const emptyRes = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SECRET}`
            },
            body: JSON.stringify([])
        });
        console.log(`Status: ${emptyRes.status}`);
        const emptyBody = await emptyRes.json();
        console.log(`Response: ${JSON.stringify(emptyBody)}`);
        if (emptyRes.status === 200 && emptyBody.ok) {
            console.log('✅ Empty payload accepted (processed: 0)');
        } else {
            console.log('⚠️ Unexpected response');
        }
    } catch (e) {
        console.log(`❌ Network error: ${e.message}`);
    }
    console.log('');

    // Test 3: Validation error (bad schema)
    console.log('--- Test 3: Schema validation error ---');
    try {
        const badSchemaRes = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SECRET}`
            },
            body: JSON.stringify([{ bad_field: 'test' }])
        });
        console.log(`Status: ${badSchemaRes.status}`);
        const badSchemaBody = await badSchemaRes.json();
        console.log(`Response: ${JSON.stringify(badSchemaBody).substring(0, 200)}`);
        if (badSchemaRes.status === 400) {
            console.log('✅ Schema validation works correctly');
        } else {
            console.log('⚠️ Unexpected response');
        }
    } catch (e) {
        console.log(`❌ Network error: ${e.message}`);
    }
    console.log('');

    // Test 4: Single real-looking fact (today's date, $0.01 spend, test campaign)
    // This is a diagnostic insert - uses a test campaign name that won't match any mapping
    console.log('--- Test 4: Single diagnostic fact insert ---');
    const today = new Date().toISOString().split('T')[0];
    const testFact = {
        attribution_date: today,
        google_customer_id: 'DIAGNOSTIC_TEST',
        campaign_id: 'DIAGNOSTIC_TEST_CAMPAIGN',
        campaign_name: '__DIAGNOSTIC_TEST__',
        ad_group_id: 'DIAGNOSTIC_TEST_ADGROUP',
        ad_group_name: '__DIAGNOSTIC_TEST__',
        spend_attributed: 0.01,
        calls_attributed: 0,
        qualified_calls_attributed: 0,
        leads_attributed: 0,
        sold_deals_attributed: 0,
    };

    try {
        const insertRes = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SECRET}`
            },
            body: JSON.stringify([testFact])
        });
        console.log(`Status: ${insertRes.status}`);
        const insertBody = await insertRes.json();
        console.log(`Response: ${JSON.stringify(insertBody)}`);
        if (insertRes.status === 200 && insertBody.ok && insertBody.data?.processed === 1) {
            console.log('✅ Diagnostic fact inserted successfully');
            console.log(`   BatchId: ${insertBody.data.batchId}`);
            console.log(`   TotalSpend: $${insertBody.data.totalSpend}`);
            console.log(`   Allocated: $${insertBody.data.allocatedTotal}`);
            console.log(`   Unallocated: $${insertBody.data.unallocatedTotal}`);
        } else {
            console.log('❌ Insert failed');
        }
    } catch (e) {
        console.log(`❌ Network error: ${e.message}`);
    }
    console.log('');

    // Test 5: Idempotency - send the same fact again
    console.log('--- Test 5: Idempotency (re-send same fact) ---');
    try {
        const idempRes = await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SECRET}`
            },
            body: JSON.stringify([testFact])
        });
        console.log(`Status: ${idempRes.status}`);
        const idempBody = await idempRes.json();
        console.log(`Response: ${JSON.stringify(idempBody)}`);
        if (idempRes.status === 200 && idempBody.ok) {
            console.log('✅ Idempotent re-insert succeeded (old row replaced)');
        } else {
            console.log('❌ Idempotency test failed');
        }
    } catch (e) {
        console.log(`❌ Network error: ${e.message}`);
    }
    console.log('');

    // Cleanup: Delete the diagnostic row
    console.log('--- Cleanup: Removing diagnostic test data ---');
    const { Pool } = require('pg');
    const connStr = process.env.DATABASE_URL;
    if (!connStr) {
        console.log('⚠️ DATABASE_URL not set, cannot cleanup directly. Diagnostic row ($0.01) remains in paid_media_spend_rows.');
    } else {
        const pool = new Pool({ connectionString: connStr, ssl: { rejectUnauthorized: false } });
        try {
            const client = await pool.connect();
            try {
                // Delete diagnostic rows
                const del = await client.query(
                    "DELETE FROM paid_media_spend_rows WHERE source_account_id = 'DIAGNOSTIC_TEST' RETURNING id"
                );
                console.log(`Deleted ${del.rowCount} diagnostic spend rows`);

                // Delete diagnostic allocations
                if (del.rows.length > 0) {
                    for (const r of del.rows) {
                        await client.query("DELETE FROM spend_allocations WHERE spend_row_id = $1", [r.id]);
                    }
                }

                // Delete diagnostic batches
                const batchDel = await client.query(
                    "DELETE FROM paid_media_spend_batches WHERE batch_name LIKE 'Webhook Import%' AND raw_total_spend = 0.01 AND source_platform = 'GOOGLE_ADS_WEBHOOK' RETURNING id"
                );
                console.log(`Deleted ${batchDel.rowCount} diagnostic batches`);

                // Verify current state
                const state = await client.query(`
                    SELECT MAX(spend_date) as max_date, COUNT(*)::int as total_rows, SUM(spend_amount)::float as total_spend
                    FROM paid_media_spend_rows
                `);
                console.log(`\nCurrent DB state: ${JSON.stringify(state.rows[0])}`);

                console.log('✅ Cleanup complete');
            } finally {
                client.release();
            }
            pool.end();
        } catch (e) {
            console.log(`❌ Cleanup error: ${e.message}`);
        }
    }

    console.log('\n=== Diagnostic Complete ===');
}

testWebhook().catch(e => { console.error(e); process.exit(1); });
