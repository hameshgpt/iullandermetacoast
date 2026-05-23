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
    console.log("=== DB AUDIT FOR ZIP PROOF ===");
    
    // Total allocations
    const totRes = await client.query("SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend FROM spend_allocations");
    console.log(`Total: rows = ${totRes.rows[0].count}, spend = $${totRes.rows[0].spend}`);

    // Mapped vs Unallocated breakdown
    const breakRes = await client.query(`
      SELECT allocation_basis, COUNT(*) as count, SUM(allocated_amount::numeric) as spend
      FROM spend_allocations
      GROUP BY allocation_basis
    `);
    console.log("Breakdown:", JSON.stringify(breakRes.rows, null, 2));

    // Scoped under Admin Org mapped rows (11111111-1111-1111-1111-111111111111)
    const adminMappedRes = await client.query(`
      SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend
      FROM spend_allocations
      WHERE organization_id = '11111111-1111-1111-1111-111111111111'
      AND allocation_basis = 'DIRECT_MATCH'
    `);
    console.log(`Admin Org Mapped: rows = ${adminMappedRes.rows[0].count}, spend = $${adminMappedRes.rows[0].spend}`);

    // Scoped under Meta Coast Direct mapped rows (8346c555-91c2-44f9-b5af-806d84be990a)
    const directMappedRes = await client.query(`
      SELECT COUNT(*) as count, SUM(allocated_amount::numeric) as spend
      FROM spend_allocations
      WHERE organization_id = '8346c555-91c2-44f9-b5af-806d84be990a'
      AND allocation_basis = 'DIRECT_MATCH'
    `);
    console.log(`Meta Coast Direct Mapped: rows = ${directMappedRes.rows[0].count}, spend = $${directMappedRes.rows[0].spend}`);

  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
