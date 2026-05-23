import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    console.log("Checking first 10 spend_allocations rows:");
    const allocations = await pool.query("SELECT id, spend_row_id, agent_id, organization_id, allocation_basis, allocated_amount, notes FROM spend_allocations LIMIT 10");
    console.table(allocations.rows);
  } catch (error) {
    console.error("Database query failed:", error);
  } finally {
    await pool.end();
  }
}

run();
