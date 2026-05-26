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
    console.log("=== RUNNING DIRECT SQL QUERY WITH JOIN FIX ===");
    
    const query = `
      WITH Facts AS (
          SELECT 
              agent_id::text as group_id,
              agent_id::text as group_name,
              SUM(spend_attributed) as spend_attributed
          FROM agent_paid_media_facts
          GROUP BY 1, 2
      ),
      AllGroups AS (
          SELECT group_id, group_name FROM Facts
      )
      SELECT 
          ag.group_id,
          ag.group_name,
          COALESCE(f.spend_attributed, 0) as spend_attributed_original,
          -- Joined with is not distinct from or null check
          (SELECT spend_attributed FROM Facts f2 WHERE f2.group_id IS NOT DISTINCT FROM ag.group_id) as spend_attributed_fixed
      FROM AllGroups ag
      LEFT JOIN Facts f ON f.group_id = ag.group_id;
    `;

    const res = await client.query(query);
    console.table(res.rows);

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
