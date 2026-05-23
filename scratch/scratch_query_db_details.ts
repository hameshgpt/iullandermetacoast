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
    console.log("=== CHECK 2: TABLE/VIEW SCHEMAS ===");

    const tablesToCheck = [
      'spend_allocations',
      'paid_media_spend_rows',
      'paid_media_spend_batches',
      'agent_paid_media_intelligence',
      'paid_media_campaign_mappings'
    ];

    const schemas: Record<string, string[]> = {};

    for (const tableName of tablesToCheck) {
      const existsRes = await client.query("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)", [tableName]);
      const exists = existsRes.rows[0].exists;
      if (exists) {
        const countRes = await client.query(`SELECT COUNT(*) as count FROM ${tableName}`);
        const colsRes = await client.query(`
          SELECT column_name, data_type 
          from information_schema.columns 
          where table_name = $1
        `, [tableName]);
        
        console.log(`\nTable [${tableName}] exists. Total rows: ${countRes.rows[0].count}`);
        const colList = colsRes.rows.map(r => `${r.column_name} (${r.data_type})`);
        console.log("Columns:", colList.join(', '));
        schemas[tableName] = colList;
      } else {
        console.log(`Table [${tableName}] DOES NOT exist.`);
      }
    }

    // Check agent_paid_media_facts view
    const viewExistsRes = await client.query("SELECT EXISTS (SELECT FROM information_schema.views WHERE table_name = 'agent_paid_media_facts')");
    const viewExists = viewExistsRes.rows[0].exists;
    console.log(`\nView [agent_paid_media_facts] exists: ${viewExists}`);
    if (viewExists) {
      const ddlRes = await client.query("SELECT view_definition FROM information_schema.views WHERE table_name = 'agent_paid_media_facts'");
      console.log("View Definition:");
      console.log(ddlRes.rows[0].view_definition);
      
      const countRes = await client.query("SELECT COUNT(*) as count FROM agent_paid_media_facts");
      console.log(`Row count: ${countRes.rows[0].count}`);
      
      const colsRes = await client.query(`
        SELECT column_name, data_type 
        from information_schema.columns 
        where table_name = 'agent_paid_media_facts'
      `);
      console.log("Columns:", colsRes.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));
    }

    console.log("\n=== CHECK 1: DATABASE COUNTS ===");

    // 1. Total spend batches
    const batchesRes = await client.query("SELECT COUNT(*) as count FROM paid_media_spend_batches");
    console.log(`Total spend batches: ${batchesRes.rows[0].count}`);

    // 2. Total stable spend rows imported
    const spendRowsRes = await client.query("SELECT COUNT(*) as count FROM paid_media_spend_rows");
    console.log(`Total stable spend rows: ${spendRowsRes.rows[0].count}`);

    // 3. Total spend dollars imported
    const spendDollarsRes = await client.query("SELECT SUM(allocated_amount::numeric) as total_spend FROM spend_allocations");
    console.log(`Total spend dollars: $${parseFloat(spendDollarsRes.rows[0].total_spend || '0').toFixed(2)}`);

    // 4. Min/max spend_date
    const minMaxDateRes = await client.query("SELECT MIN(spend_date) as min_date, MAX(spend_date) as max_date FROM paid_media_spend_rows");
    console.log(`Min spend_date: ${minMaxDateRes.rows[0].min_date}, Max spend_date: ${minMaxDateRes.rows[0].max_date}`);

    // 5. Rows imported today (using spend_date or created_at if exists - let's check what exists in paid_media_spend_rows)
    // Looking at the columns, let's see how to query today. 
    // Usually spend_date is the date of spend. Let's query based on spend_date.
    const todayRes = await client.query("SELECT COUNT(*) as count FROM paid_media_spend_rows WHERE spend_date = CURRENT_DATE");
    const last7Res = await client.query("SELECT COUNT(*) as count FROM paid_media_spend_rows WHERE spend_date >= CURRENT_DATE - INTERVAL '7 days'");
    const last30Res = await client.query("SELECT COUNT(*) as count FROM paid_media_spend_rows WHERE spend_date >= CURRENT_DATE - INTERVAL '30 days'");
    console.log(`Rows with spend_date = today (CURRENT_DATE): ${todayRes.rows[0].count}`);
    console.log(`Rows with spend_date in LAST_7_DAYS: ${last7Res.rows[0].count}`);
    console.log(`Rows with spend_date in LAST_30_DAYS: ${last30Res.rows[0].count}`);

    // Let's also check if there is an import_date or batch run date or something.
    // Let's see allocation counts
    const allocBasisRes = await client.query(`
      SELECT allocation_basis, COUNT(*) as count, SUM(allocated_amount::numeric) as spend
      FROM spend_allocations
      GROUP BY allocation_basis
    `);
    console.log("\nAllocation Basis counts:");
    console.table(allocBasisRes.rows);

  } catch (error) {
    console.error("Database query failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
