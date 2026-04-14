const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    console.log("Creating strict indexes for Attribution Reporting Engine...");

    // Leads Indexes
    await c.query(`CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at);`);
    await c.query(`CREATE INDEX IF NOT EXISTS idx_leads_utm_campaign ON leads(utm_campaign);`);
    
    // Applications Indexes
    await c.query(`CREATE INDEX IF NOT EXISTS idx_applications_created_at ON applications(created_at);`);
    await c.query(`CREATE INDEX IF NOT EXISTS idx_applications_client_id ON applications(client_id);`);

    // Policies Indexes
    await c.query(`CREATE INDEX IF NOT EXISTS idx_policies_created_at ON policies(created_at);`);
    await c.query(`CREATE INDEX IF NOT EXISTS idx_policies_application_id ON policies(application_id);`);

    // Commissions Indexes
    await c.query(`CREATE INDEX IF NOT EXISTS idx_policy_commissions_created_at ON policy_commissions(created_at);`);
    await c.query(`CREATE INDEX IF NOT EXISTS idx_policy_commissions_policy_id ON policy_commissions(policy_id);`);

    // Clients Foreign Key Index (if missing)
    await c.query(`CREATE INDEX IF NOT EXISTS idx_clients_source_lead_id ON clients(source_lead_id);`);

    console.log("Indexes fully materialized.");
  } catch (err) {
    console.error('Indexing Error:', err);
  } finally {
    await c.end();
  }
}

run();
