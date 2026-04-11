const { Client } = require('pg');
const client = new Client({
  connectionString: 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require'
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
