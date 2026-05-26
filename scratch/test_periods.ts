import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function runPeriod(client: any, period: string) {
  let dateClauseFacts = '';
  if (period === 'today') {
      dateClauseFacts += ` AND attribution_date >= current_date`;
  } else if (period === 'week') {
      dateClauseFacts += ` AND attribution_date >= date_trunc('week', current_date)`;
  } else if (period === 'month') {
      dateClauseFacts += ` AND attribution_date >= date_trunc('month', current_date)`;
  }

  const query = `
      WITH Facts AS (
          SELECT 
              agent_id::text as group_id,
              agent_id::text as group_name,
              SUM(spend_attributed) as spend_attributed,
              SUM(calls_attributed) as calls_attributed,
              SUM(qualified_calls_attributed) as qualified_calls_attributed
          FROM agent_paid_media_facts
          WHERE 1=1 ${dateClauseFacts}
          GROUP BY 1, 2
      )
      SELECT 
          group_id,
          group_name,
          COALESCE(spend_attributed, 0) as spend_attributed
      FROM Facts
      ORDER BY spend_attributed DESC;
  `;
  
  const res = await client.query(query);
  return res.rows;
}

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== AD PERFORMANCE PERIOD TESTS ===");
    
    // Check current time / date from DB
    const dbTime = await client.query("SELECT NOW() as now, CURRENT_DATE as today");
    console.log("Database Current Date/Time:", dbTime.rows[0]);

    // Check min/max spend dates
    const dateRange = await client.query(`
      SELECT MIN(spend_date) as min_date, MAX(spend_date) as max_date, COUNT(*)::int as total_rows
      FROM paid_media_spend_rows
    `);
    console.log("Total imported spend rows date range:", dateRange.rows[0]);

    const periods = ['today', 'week', 'month', 'all'];
    for (const p of periods) {
      const rows = await runPeriod(client, p);
      let total = 0;
      let nonNullAgentCount = 0;
      let nullAgentSpend = 0;
      let totalRows = rows.length;

      for (const r of rows) {
        const spend = parseFloat(r.spend_attributed || '0');
        total += spend;
        if (r.group_id !== null && r.group_id !== 'null' && r.group_id !== undefined) {
          nonNullAgentCount++;
        } else {
          nullAgentSpend += spend;
        }
      }

      console.log(`\nPeriod: [${p.toUpperCase()}]`);
      console.log(`- Total returned Facts rows: ${totalRows}`);
      console.log(`- Total spend across all returned rows: $${total.toFixed(2)}`);
      console.log(`- Mapped to Null/Company (agent_id = NULL): $${nullAgentSpend.toFixed(2)}`);
      console.log(`- Number of rows with Non-Null agent_id: ${nonNullAgentCount}`);
    }

    console.log("\n=== ALL-TIME SPEND DETAILS BY ATTRIBUTION DATE ===");
    const attrDates = await client.query(`
      SELECT attribution_date, COUNT(*)::int as sa_count, SUM(spend_attributed::numeric)::float as spend_total
      FROM agent_paid_media_facts
      GROUP BY attribution_date
      ORDER BY attribution_date DESC
      LIMIT 10
    `);
    console.log("Latest spend attributions in agent_paid_media_facts (top 10):", JSON.stringify(attrDates.rows, null, 2));

  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
