import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';
import * as fs from 'fs';
import * as path from 'path';

async function run() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrations/006_carrier_classifications.sql'), 'utf-8');
  const client = await pool.connect();
  try {
     await client.query('BEGIN');
     await client.query(sql);
     await client.query('COMMIT');
     console.log("Migration successful");
  } catch (e) {
     await client.query('ROLLBACK');
     console.error("Migration failed:", e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
