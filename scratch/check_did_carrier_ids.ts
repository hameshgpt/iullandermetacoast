import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    const res = await client.query(`
      SELECT di.id, di.carrier_name as inventory_carrier_name, di.did_number, di.carrier_id, c.name as mapped_carrier_name 
      FROM carrier_did_inventory di
      LEFT JOIN carriers c ON di.carrier_id = c.id
    `);
    console.log("INVENTORY DID MAPPINGS IN DB:");
    console.log(JSON.stringify(res.rows, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
