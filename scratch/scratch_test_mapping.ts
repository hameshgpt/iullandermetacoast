import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const campaignId = '23746853886';
const campaignName = 'Bankers Life - Search - Exact';
const adGroupId = '190606771890';
const adGroupName = 'Ad group 1';
const agentId = '9278938c-a10c-4a6b-b760-cf43268a35a0'; // Phase Owner
const orgId = '8346c555-91c2-44f9-b5af-806d84be990a'; // Meta Coast Direct

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== STEP 1: BEFORE MAPPING ===");
    
    // Count unallocated rows and spend total for Bankers Life
    const beforeRes = await client.query(`
      SELECT COUNT(*) as count, SUM(sa.allocated_amount::numeric) as spend
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1
      AND sa.allocation_basis = 'UNALLOCATED'
    `, [campaignId]);
    
    const beforeCount = beforeRes.rows[0].count;
    const beforeSpend = beforeRes.rows[0].spend || 0;
    
    console.log(`Unallocated rows for campaign ${campaignName}: ${beforeCount}`);
    console.log(`Unallocated spend for campaign ${campaignName}: $${beforeSpend}`);

    // Total rows/spend in database before
    const totalBeforeRes = await client.query("SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend FROM spend_allocations");
    console.log(`Total database allocations count (all campaigns): ${totalBeforeRes.rows[0].count}`);
    console.log(`Total database allocations spend (all campaigns): $${totalBeforeRes.rows[0].spend}`);

    console.log("\n=== STEP 2: APPLYING MAPPING ===");
    await client.query('BEGIN');
    
    // 1. Insert campaign mapping
    const mappingRes = await client.query(`
      INSERT INTO paid_media_campaign_mappings (
        google_customer_id, campaign_id, campaign_name, ad_group_id, ad_group_name,
        carrier, source, agent_id, organization_id, allocation_mode, status, effective_start_date
      ) VALUES (
        '1208693739', $1, $2, $3, $4, 'Bankers Life', 'GOOGLE_ADS_WEBHOOK', $5, $6, 'DIRECT_AGENT', 'ACTIVE', '2026-04-01'
      ) RETURNING id
    `, [campaignId, campaignName, adGroupId, adGroupName, agentId, orgId]);
    
    const mappingId = mappingRes.rows[0].id;
    console.log(`Created mapping rule ID: ${mappingId}`);
    
    // 2. Fetch matches to update (simulate unmapped resolved logic)
    const matchesRes = await client.query(`
      SELECT sa.id
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1 AND sa.allocation_basis = 'UNALLOCATED'
    `, [campaignId]);
    
    const matchIds = matchesRes.rows.map(r => r.id);
    console.log(`Found ${matchIds.length} matching unallocated rows to resolve.`);
    
    // 3. Update spend allocations
    if (matchIds.length > 0) {
      const updateRes = await client.query(`
        UPDATE spend_allocations
        SET allocation_basis = 'DIRECT_MATCH',
            agent_id = $1,
            organization_id = $2
        WHERE id = ANY($3)
      `, [agentId, orgId, matchIds]);
      console.log(`Resolved allocations rowCount: ${updateRes.rowCount}`);
    }
    
    await client.query('COMMIT');
    console.log("Mapping transaction committed successfully!");

    console.log("\n=== STEP 3: AFTER MAPPING ===");
    
    // Count unallocated rows for this campaign now (should be 0)
    const unallocatedAfterRes = await client.query(`
      SELECT COUNT(*) as count, SUM(sa.allocated_amount::numeric) as spend
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1
      AND sa.allocation_basis = 'UNALLOCATED'
    `, [campaignId]);
    
    // Count mapped rows for this campaign now (should match beforeCount)
    const mappedAfterRes = await client.query(`
      SELECT COUNT(*) as count, SUM(sa.allocated_amount::numeric) as spend
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE pr.source_campaign_id = $1
      AND sa.allocation_basis = 'DIRECT_MATCH'
      AND sa.agent_id = $2
    `, [campaignId, agentId]);

    console.log(`Unallocated rows for campaign ${campaignName} after: ${unallocatedAfterRes.rows[0].count}`);
    console.log(`Mapped rows for campaign ${campaignName} after: ${mappedAfterRes.rows[0].count}`);
    console.log(`Mapped spend for campaign ${campaignName} after: $${mappedAfterRes.rows[0].spend}`);

    // Verify total spend remains unchanged
    const totalAfterRes = await client.query("SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend FROM spend_allocations");
    console.log(`Total database allocations count after: ${totalAfterRes.rows[0].count}`);
    console.log(`Total database allocations spend after: $${totalAfterRes.rows[0].spend}`);
    
    const countDiff = totalAfterRes.rows[0].count - totalBeforeRes.rows[0].count;
    const spendDiff = Number(totalAfterRes.rows[0].spend) - Number(totalBeforeRes.rows[0].spend);
    console.log(`Allocations Count Difference: ${countDiff} (Expect: 0)`);
    console.log(`Allocations Spend Difference: $${spendDiff.toFixed(2)} (Expect: 0.00)`);

    console.log("\n=== STEP 4: VERIFY AD PERFORMANCE API OUTPUT AFTER MAPPING ===");
    
    const selectGroupFacts = "agent_id::text as group_id, agent_id::text as group_name";
    const selectGroupApps = "a.agent_id::text as group_id, a.agent_id::text as group_name";
    const selectGroupComms = "pc.agent_id::text as group_id, pc.agent_id::text as group_name";
    const selectGroupLedger = "cle.payee_user_id::text as group_id, cle.payee_user_id::text as group_name";

    const query = `
        WITH Facts AS (
            SELECT 
                ${selectGroupFacts},
                SUM(spend_attributed) as spend_attributed,
                SUM(calls_attributed) as calls_attributed,
                SUM(qualified_calls_attributed) as qualified_calls_attributed
            FROM agent_paid_media_facts
            WHERE 1=1
            GROUP BY 1, 2
        ),
        Apps AS (
            SELECT 
                ${selectGroupApps},
                COUNT(a.id) FILTER (WHERE a.status IN ('SUBMITTED', 'APPROVED')) as policies_submitted,
                SUM(a.annual_premium) FILTER (WHERE a.status IN ('SUBMITTED', 'APPROVED')) as ap_submitted,
                COUNT(p.id) FILTER (WHERE p.status = 'ACTIVE') as policies_issued,
                SUM(p.annual_premium) FILTER (WHERE p.status = 'ACTIVE') as ap_issued
            FROM applications a
            LEFT JOIN leads l on a.lead_source_id = l.id
            LEFT JOIN policies p on p.application_id = a.id
            WHERE 1=1
            GROUP BY 1, 2
        ),
        Comms AS (
            SELECT 
                ${selectGroupComms},
                COUNT(DISTINCT pc.policy_id) as policies_paid,
                SUM(p.annual_premium) as ap_paid,
                SUM(pc.paid_commission) as gross_commission,
                SUM(pc.agency_net_override_spread) as house_spread
            FROM policy_commissions pc
            JOIN policies p ON p.id = pc.policy_id
            JOIN applications a ON a.id = p.application_id
            LEFT JOIN leads l on a.lead_source_id = l.id
            WHERE 1=1
            GROUP BY 1, 2
        ),
        Ledger AS (
            SELECT 
                ${selectGroupLedger},
                SUM(cle.amount) FILTER (WHERE cle.entry_type = 'CHARGEBACK_DEBIT') as chargeback_debits,
                SUM(cle.amount) FILTER (WHERE cle.entry_type = 'RECOVERY_CREDIT') as recovery_credits
            FROM commission_ledger_entries cle
            WHERE 1=1
            GROUP BY 1, 2
        ),
        AllGroups AS (
            SELECT group_id, group_name FROM Facts
            UNION
            SELECT group_id, group_name FROM Apps
            UNION
            SELECT group_id, group_name FROM Comms
            UNION
            SELECT group_id, group_name FROM Ledger WHERE group_id != 'N/A'
        )
        SELECT 
            ag.group_id,
            ag.group_name,
            COALESCE(f.spend_attributed, 0) as spend_attributed,
            COALESCE(a.policies_submitted, 0) as policies_submitted,
            COALESCE(a.ap_submitted, 0) as ap_submitted,
            COALESCE(a.policies_issued, 0) as policies_issued,
            COALESCE(a.ap_issued, 0) as ap_issued,
            COALESCE(c.policies_paid, 0) as policies_paid,
            COALESCE(c.ap_paid, 0) as ap_paid,
            COALESCE(c.gross_commission, 0) as gross_commission,
            COALESCE(c.house_spread, 0) as house_spread,
            COALESCE(l.chargeback_debits, 0) as chargeback_debits,
            COALESCE(l.recovery_credits, 0) as recovery_credits
        FROM AllGroups ag
        LEFT JOIN Facts f ON f.group_id = ag.group_id
        LEFT JOIN Apps a ON a.group_id = ag.group_id
        LEFT JOIN Comms c ON c.group_id = ag.group_id
        LEFT JOIN Ledger l ON l.group_id = ag.group_id
        ORDER BY spend_attributed DESC, ap_submitted DESC;
    `;

    const { rows } = await client.query(query);
    console.log("\nSQL Rows returned after test mapping is applied:");
    
    // Resolve agent name
    const { rows: users } = await client.query('SELECT id, first_name, last_name FROM users WHERE id = $1', [agentId]);
    const agentName = `${users[0].first_name} ${users[0].last_name}`;
    
    console.table(rows.map(r => ({
      group_id: r.group_id,
      group_name: r.group_id === agentId ? agentName : r.group_name,
      spend_attributed: `$${parseFloat(r.spend_attributed).toFixed(2)}`,
      policies_submitted: r.policies_submitted,
      policies_issued: r.policies_issued
    })));

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Test mapping failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
