require('dotenv').config({ path: '.env.superfresh.local' });
const { Pool } = require('pg');

// Sanitize connection string exactly like Vercel mock
const rawUrl = process.env.POSTGRES_URL || process.env.DATABASE_URL;
const safeUrl = rawUrl ? rawUrl.replace(/^"(.*)"$/, '$1').trim() : '';

const pool = new Pool({
  connectionString: safeUrl
});

async function run() {
  const client = await pool.connect();
  try {
    await client.query(`ALTER TABLE carriers ADD COLUMN IF NOT EXISTS agency_commission_rate NUMERIC DEFAULT 0;`);
    await client.query(`ALTER TABLE carriers ADD COLUMN IF NOT EXISTS advanceable_months INT DEFAULT 0;`);
    await client.query(`ALTER TABLE carriers ADD COLUMN IF NOT EXISTS default_agent_commission_rate NUMERIC DEFAULT 0;`);
    await client.query(`ALTER TABLE carriers ADD COLUMN IF NOT EXISTS product_type TEXT NULL;`);
    await client.query(`ALTER TABLE carriers ADD COLUMN IF NOT EXISTS effective_date DATE NULL;`);
    console.log("Migration complete.");
  } catch(e) {
    console.error(e);
  } finally {
    client.release();
    pool.end();
  }
}

run();
