require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
const bcrypt = require('bcryptjs');

async function run() {
  const client = new Client({
    connectionString: process.env.POSTGRES_URL,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();
  const hash = bcrypt.hashSync('TestPass2026!', 10);
  
  try {
    await client.query(`
      INSERT INTO users (first_name, last_name, email, role, password_hash)
      VALUES ('Alice', 'Agent', 'agent@mcf.local', 'AGENT', $1)
      ON CONFLICT (email) DO UPDATE SET password_hash = $1
    `, [hash]);
    console.log("Agent user secured in prod DB.");
  } catch (e) {
    console.error("Agent error:", e.message);
  }
  
  try {
    const { rows } = await client.query('SELECT id, email, role FROM users');
    console.table(rows);
  } catch(e) {}
  
  await client.end();
}
run();
