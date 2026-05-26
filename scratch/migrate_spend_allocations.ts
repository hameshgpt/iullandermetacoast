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
    console.log("=== ADDING AUDIT COLUMNS TO SPEND_ALLOCATIONS ===");
    await client.query('BEGIN');

    // Add paid_media_campaign_mapping_id column if it doesn't exist
    await client.query(`
      ALTER TABLE spend_allocations
      ADD COLUMN IF NOT EXISTS paid_media_campaign_mapping_id UUID REFERENCES paid_media_campaign_mappings(id) ON DELETE SET NULL;
    `);

    // Add previous_allocation_basis column if it doesn't exist
    await client.query(`
      ALTER TABLE spend_allocations
      ADD COLUMN IF NOT EXISTS previous_allocation_basis VARCHAR;
    `);

    await client.query('COMMIT');
    console.log("Audit columns checked/added successfully to spend_allocations!");

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Migration failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
