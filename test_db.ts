import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const { rows } = await pool.query("SELECT DISTINCT u.id, u.email, u.first_name, u.last_name FROM agent_paid_media_facts a JOIN users u ON a.agent_id = u.id");
  console.log(rows);
  process.exit(0);
}
run();
