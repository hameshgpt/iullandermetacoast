require('dotenv').config({ path: '.env.superfresh.local' });
const { Pool } = require('pg');

const rawUrl = process.env.POSTGRES_URL || process.env.DATABASE_URL;
const safeUrl = rawUrl ? rawUrl.replace(/^"(.*)"$/, '$1').trim() : '';
const pool = new Pool({ connectionString: safeUrl });

async function run() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'policies';`);
    console.log(rows);
  } finally {
    client.release();
    pool.end();
  }
}
run();
