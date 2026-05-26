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
        const res = await client.query(`SELECT id, carrier_id, carrier_name, did_number, landing_url FROM carrier_did_inventory`);
        console.log(res.rows);
    } finally {
        client.release();
        await pool.end();
    }
}

run().catch(console.error);
