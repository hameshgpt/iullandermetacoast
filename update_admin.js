require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function run() {
  const client = new Client({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const hash = bcrypt.hashSync('TestPass2026!', 10);
  await client.query(`UPDATE users SET password_hash = $1`, [hash]);
  console.log("All passwords synced to TestPass2026!");
  await client.end();
}
run();
