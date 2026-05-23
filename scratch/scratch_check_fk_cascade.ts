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
    const res = await client.query(`
      SELECT conname, pg_get_constraintdef(oid) 
      FROM pg_constraint 
      WHERE conrelid = 'spend_allocations'::regclass
    `);
    console.log("Constraints on spend_allocations:");
    console.table(res.rows);
  } catch (error) {
    console.error("Query failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
