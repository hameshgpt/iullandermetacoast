import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== DB CLEANUP: REMOVING ALL TEST MAPPINGS ===");
    
    await client.query('BEGIN');

    // 1. Delete mapping rules
    const delMappings = await client.query(`
      DELETE FROM paid_media_campaign_mappings
      WHERE campaign_name IN ('TruStage - Search - Exact', 'Bankers Life - Search - Exact', 'TruStage', 'Bankers Life')
    `);
    console.log(`Deleted mapping rules: ${delMappings.rowCount}`);

    // 2. Revert allocations to UNALLOCATED
    const revertAllocations = await client.query(`
      UPDATE spend_allocations
      SET allocation_basis = 'UNALLOCATED',
          agent_id = NULL,
          organization_id = NULL
      WHERE allocation_basis = 'DIRECT_MATCH'
    `);
    console.log(`Reverted allocations count: ${revertAllocations.rowCount}`);

    await client.query('COMMIT');
    console.log("Cleanup transaction committed successfully!");

    // 3. Final Verification Audit
    const countRes = await client.query("SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend FROM spend_allocations");
    const basisRes = await client.query(`
      SELECT allocation_basis, COUNT(*) as count, SUM(allocated_amount::numeric) as spend
      FROM spend_allocations
      GROUP BY allocation_basis
    `);
    const mappingCountRes = await client.query("SELECT COUNT(*) as count FROM paid_media_campaign_mappings");

    console.log("\n=== FINAL PRODUCTION AUDIT AFTER CLEANUP ===");
    console.log(`Total spend allocations in DB: rows = ${countRes.rows[0].count}, spend = $${parseFloat(countRes.rows[0].spend || '0').toFixed(2)}`);
    console.log("Allocation Basis Breakdown:");
    console.table(basisRes.rows);
    console.log(`Total campaign mappings left in DB: ${mappingCountRes.rows[0].count}`);

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Cleanup failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
