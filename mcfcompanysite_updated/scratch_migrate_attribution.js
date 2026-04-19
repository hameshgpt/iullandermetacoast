const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    console.log("Starting schema mutations based on revised plan...");

    // Leads fields
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS not_sold_reason_code VARCHAR(100)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS not_sold_reason_detail TEXT`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_outcome_code VARCHAR(100)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_outcome_detail TEXT`);

    // Leads Denormalized Attribution
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm_source VARCHAR(255)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm_medium VARCHAR(255)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm_campaign VARCHAR(255)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm_adset VARCHAR(255)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm_ad VARCHAR(255)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS fbclid VARCHAR(255)`);
    await c.query(`ALTER TABLE leads ADD COLUMN IF NOT EXISTS gclid VARCHAR(255)`);

    // Applications fields
    await c.query(`ALTER TABLE applications ADD COLUMN IF NOT EXISTS not_sold_reason_code VARCHAR(100)`);
    await c.query(`ALTER TABLE applications ADD COLUMN IF NOT EXISTS not_sold_reason_detail TEXT`);

    console.log("Migration completely executed with no thrown errors.");
  } catch (err) {
    console.error('Migration Database Error:', err);
  } finally {
    await c.end();
  }
}

run();
