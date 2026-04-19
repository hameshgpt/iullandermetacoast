require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
async function run() {
  const client = new Client({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const res = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users';");
    console.log("Columns:", res.rows.map(r => r.column_name));
  } catch (e) {
      console.error("DB Error:", e);
  } finally {
    await client.end();
  }
}
run();
