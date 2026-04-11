require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');

async function run() {
  const client = new Client({
    connectionString: process.env.POSTGRES_URL,
    ssl: { rejectUnauthorized: false }
  });
  try {
    await client.connect();
    const res = await client.query('SELECT id, email, role FROM users;');
    console.log("Users in prod DB:");
    console.table(res.rows);
  } catch (err) {
    console.error("DB Error:", err.message);
  } finally {
    await client.end();
  }
}
run();
