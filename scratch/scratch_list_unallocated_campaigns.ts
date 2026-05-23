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
      SELECT pr.source_campaign_id, pr.campaign_name, COUNT(*) as count, SUM(sa.allocated_amount::numeric) as spend
      FROM spend_allocations sa
      JOIN paid_media_spend_rows pr ON sa.spend_row_id = pr.id
      WHERE sa.allocation_basis = 'UNALLOCATED'
      GROUP BY pr.source_campaign_id, pr.campaign_name
      ORDER BY spend DESC
    `);
    console.log("UNALLOCATED CAMPAIGNS:");
    console.log(JSON.stringify(res.rows, null, 2));
  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
