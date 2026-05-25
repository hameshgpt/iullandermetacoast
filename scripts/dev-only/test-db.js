const { Client } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const client = new Client({
  connectionString: process.env.DATABASE_URL
});
client.connect().then(() => {
  return client.query(`SELECT id FROM leads ORDER BY created_at ASC LIMIT $1 OFFSET $2`, [50, 0]);
}).then(res => {
  console.log("SUCCESS:", res.rowCount);
  return client.end();
}).catch(err => {
  console.error("ERROR:", err.message);
  client.end();
});
