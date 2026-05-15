const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'tasks'")
  .then(res => {
    console.log("Tasks columns:", res.rows.map(r => r.column_name).join(', '));
  })
  .catch(console.error)
  .finally(() => pool.end());
