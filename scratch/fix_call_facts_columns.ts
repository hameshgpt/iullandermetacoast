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
    console.log("=== DROPPING LEGACY CALL INGESTION TABLES TO RESOLVE SCHEMA DRIFT ===");
    await client.query('BEGIN');

    await client.query('DROP TABLE IF EXISTS call_spend_allocations CASCADE');
    await client.query('DROP TABLE IF EXISTS call_facts CASCADE');
    await client.query('DROP TABLE IF EXISTS agent_dialer_aliases CASCADE');
    await client.query('DROP TABLE IF EXISTS call_import_rows CASCADE');
    await client.query('DROP TABLE IF EXISTS call_import_batches CASCADE');

    await client.query('COMMIT');
    console.log("=== LEGACY TABLES DROPPED SUCCESSFULLY ===");
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Cleanup failed:", error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
