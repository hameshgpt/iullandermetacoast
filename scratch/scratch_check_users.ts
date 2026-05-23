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
    console.log("=== USERS IN SYSTEM ===");
    const usersRes = await client.query("SELECT id, first_name, last_name, email, role, status FROM users");
    console.table(usersRes.rows);

    console.log("\n=== CAMPAIGN MAPPINGS ===");
    const mappingsRes = await client.query("SELECT * FROM paid_media_campaign_mappings");
    console.table(mappingsRes.rows);

    console.log("\n=== ALLOCATIONS FOR DIRECT MATCH ===");
    const directRes = await client.query(`
      SELECT sa.agent_id, sa.organization_id, sa.allocated_amount, sr.campaign_name
      FROM spend_allocations sa
      JOIN paid_media_spend_rows sr ON sa.spend_row_id = sr.id
      WHERE sa.allocation_basis = 'DIRECT_MATCH'
    `);
    console.table(directRes.rows);

  } catch (error) {
    console.error("Failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
