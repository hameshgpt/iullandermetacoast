import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const client = await pool.connect();
  try {
     const { rows } = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_name LIKE '%carrier%'
     `);
     console.log("Tables matching 'carrier':", rows);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
