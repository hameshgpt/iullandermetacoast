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
    console.log("=== VIEW DEFINITION ===");
    const res = await client.query(`
      SELECT view_definition 
      FROM information_schema.views 
      WHERE table_name = 'agent_paid_media_facts'
    `);
    if (res.rows.length > 0) {
      console.log(res.rows[0].view_definition);
    } else {
      console.log("agent_paid_media_facts is not a view, check if it is a table");
      const tableRes = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'agent_paid_media_facts'
      `);
      console.log("Columns:", tableRes.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
