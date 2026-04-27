import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const client = await pool.connect();
  try {
     const { rows } = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'agent_paid_media_facts'
     `);
     console.log(rows);
     
     const { rows: syncRows } = await client.query('SELECT MAX(created_at) as last_created, MAX(updated_at) as last_updated, MAX(attribution_date) as last_attr FROM agent_paid_media_facts');
     console.log("DB Max Dates:", syncRows[0]);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
