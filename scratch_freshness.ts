import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const client = await pool.connect();
  try {
     console.log("=== 2. Freshness Proof ===");
     
     const { rows: maxDates } = await client.query(`
        SELECT 
            MAX(attribution_date) as max_attribution_date,
            MAX(created_at) as max_created_at
        FROM agent_paid_media_facts
     `);
     console.log("agent_paid_media_facts Max Dates:", maxDates[0]);
     
     const { rows: counts } = await client.query(`
        SELECT attribution_date, COUNT(*) as count
        FROM agent_paid_media_facts
        GROUP BY attribution_date
        ORDER BY attribution_date DESC
        LIMIT 5
     `);
     console.log("agent_paid_media_facts Last 5 Days Counts:", counts);
     
     console.log("\n=== Application Statuses ===");
     const { rows: statuses } = await client.query(`
        SELECT DISTINCT status FROM applications
     `);
     console.log("Application statuses:", statuses.map(r => r.status));
     
     // Check webhook logs if possible
     console.log("\n=== Checking for Webhook Logs ===");
     const { rows: webhookLogs } = await client.query(`
        SELECT count(*) FROM audit_logs WHERE action = 'GOOGLE_ADS_WEBHOOK'
     `).catch(() => ({ rows: [] }));
     if (webhookLogs.length) console.log("Webhook audit logs count:", webhookLogs[0].count);
     
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
