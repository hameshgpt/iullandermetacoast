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
    console.log("=== COLUMNS IN organizations ===");
    const orgsCols = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'organizations'
    `);
    console.log(orgsCols.rows);

    console.log("\n=== COLUMNS IN organization_memberships ===");
    const membersCols = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'organization_memberships'
    `);
    console.log(membersCols.rows);
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
