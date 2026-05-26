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
    console.log("=== DIAGNOSING agent_paid_media_facts ROW DETAILS ===");
    
    // Query total spend in view
    const totalView = await client.query("SELECT COUNT(*)::int as count, SUM(spend_attributed) as spend FROM agent_paid_media_facts");
    console.log("Total view spend details:", totalView.rows[0]);

    // Query spend in view by matching allocations
    const matches = await client.query(`
      SELECT sa.allocation_basis, COUNT(*)::int as count, SUM(sa.allocated_amount::numeric)::float as spend
      FROM agent_paid_media_facts apm
      JOIN spend_allocations sa ON apm.id = sa.id
      GROUP BY sa.allocation_basis
    `);
    console.log("Spend rollups by allocation_basis:", matches.rows);

    // Let's test different filter approaches
    const testNotIn = await client.query(`
      SELECT COUNT(*)::int as count, SUM(spend_attributed) as spend 
      FROM agent_paid_media_facts 
      WHERE id NOT IN (SELECT id FROM spend_allocations WHERE allocation_basis = 'UNALLOCATED')
    `);
    console.log("Filter: NOT IN UNALLOCATED -> result:", testNotIn.rows[0]);

    const testInDirect = await client.query(`
      SELECT COUNT(*)::int as count, SUM(spend_attributed) as spend 
      FROM agent_paid_media_facts 
      WHERE id IN (SELECT id FROM spend_allocations WHERE allocation_basis = 'DIRECT_MATCH')
    `);
    console.log("Filter: IN DIRECT_MATCH -> result:", testInDirect.rows[0]);

    const testExists = await client.query(`
      SELECT COUNT(*)::int as count, SUM(spend_attributed) as spend 
      FROM agent_paid_media_facts apm
      WHERE EXISTS (
        SELECT 1 FROM spend_allocations sa 
        WHERE sa.id = apm.id AND sa.allocation_basis = 'DIRECT_MATCH'
      )
    `);
    console.log("Filter: EXISTS DIRECT_MATCH -> result:", testExists.rows[0]);

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
