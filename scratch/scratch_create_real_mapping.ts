import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const campaignId = '23752207091';
const campaignName = 'TruStage - Search - Exact';
const adGroupId = '190606771890'; // Default ad group
const adGroupName = 'Ad group 1';
const agentId = '8f64a4fd-e208-4779-b58b-1495d040da1f'; // Active Test Agent in admin's org
const orgId = '11111111-1111-1111-1111-111111111111'; // Admin's Org (Meta Coast)

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== MAPPING CAMPAIGN TO TEST AGENT IN ADMIN ORG ===");
    
    // Count unallocated rows for TruStage before
    const beforeRes = await client.query(`
      SELECT COUNT(*) as count, SUM(sa.allocated_amount::numeric) as spend
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1
      AND sa.allocation_basis = 'UNALLOCATED'
    `, [campaignId]);
    console.log(`Unallocated rows before: ${beforeRes.rows[0].count}, Spend: $${beforeRes.rows[0].spend}`);

    await client.query('BEGIN');

    // 1. Insert campaign mapping
    const mappingRes = await client.query(`
      INSERT INTO paid_media_campaign_mappings (
        google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name,
        carrier, source, agent_id, organization_id, allocation_mode, status, effective_start_date
      ) VALUES (
        '1208693739', $1, $2, $3, $4, 'TruStage', 'GOOGLE_ADS_WEBHOOK', $5, $6, 'DIRECT_AGENT', 'ACTIVE', '2026-04-01'
      ) RETURNING id
    `, [campaignId, campaignName, adGroupId, adGroupName, agentId, orgId]);
    console.log(`Inserted mapping ID: ${mappingRes.rows[0].id}`);

    // 2. Fetch matches to update
    const matchesRes = await client.query(`
      SELECT sa.id
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1 AND sa.allocation_basis = 'UNALLOCATED'
    `, [campaignId]);
    const matchIds = matchesRes.rows.map(r => r.id);
    console.log(`Found ${matchIds.length} allocations to resolve...`);

    // 3. Update allocations
    if (matchIds.length > 0) {
      await client.query(`
        UPDATE spend_allocations
        SET allocation_basis = 'DIRECT_MATCH',
            agent_id = $1,
            organization_id = $2
        WHERE id = ANY($3)
      `, [agentId, orgId, matchIds]);
    }

    await client.query('COMMIT');
    console.log("Transaction committed successfully!");

    // Verification check
    const afterRes = await client.query(`
      SELECT COUNT(*) as count, SUM(sa.allocated_amount::numeric) as spend
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1
      AND sa.allocation_basis = 'DIRECT_MATCH'
      AND sa.agent_id = $2
    `, [campaignId, agentId]);
    console.log(`Mapped rows after: ${afterRes.rows[0].count}, Spend: $${afterRes.rows[0].spend}`);

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Mapping script failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
