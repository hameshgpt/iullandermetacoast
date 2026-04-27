import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const client = await pool.connect();
  try {
     const { rows: cols } = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'carriers'
     `);
     console.log("Carrier columns:", cols);
     
     const { rows: data } = await client.query('SELECT * FROM carriers ORDER BY name');
     console.log("Carriers:", data.map(r => r.name));
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
