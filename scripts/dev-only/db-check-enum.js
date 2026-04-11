require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
async function run() {
  const client = new Client({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    // Get enum values
    const res = await client.query(`
      SELECT n.nspname AS enum_schema, t.typname AS enum_name, e.enumlabel AS enum_value
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
      WHERE t.typname = 'policy_status';
    `);
    console.log("Enum values from DB:", res.rows);
  } catch (e) {
      console.error("DB Error:", e);
  } finally {
    await client.end();
  }
}
run();
