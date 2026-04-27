import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const client = await pool.connect();
  try {
     console.log("=== 1. Production DB freshness ===");
     
     // agent_paid_media_facts
     const { rows: factsMax } = await client.query(`SELECT MAX(attribution_date) as max_attr, MAX(created_at) as max_created FROM agent_paid_media_facts`);
     console.log("agent_paid_media_facts MAX Dates:", factsMax[0]);
     
     const { rows: factsCounts } = await client.query(`
        SELECT attribution_date, COUNT(*) as count 
        FROM agent_paid_media_facts
        WHERE attribution_date >= current_date - interval '7 days'
        GROUP BY attribution_date
        ORDER BY attribution_date DESC
     `);
     console.log("agent_paid_media_facts 7-day counts:", factsCounts);
     
     // agent_paid_media_intelligence
     const { rows: intMax } = await client.query(`SELECT MAX(attribution_date) as max_attr, MAX(created_at) as max_created FROM agent_paid_media_intelligence`);
     console.log("agent_paid_media_intelligence MAX Dates:", intMax[0]);
     
     const { rows: intCounts } = await client.query(`
        SELECT attribution_date, COUNT(*) as count 
        FROM agent_paid_media_intelligence
        WHERE attribution_date >= current_date - interval '7 days'
        GROUP BY attribution_date
        ORDER BY attribution_date DESC
     `);
     console.log("agent_paid_media_intelligence 7-day counts:", intCounts);
     
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
