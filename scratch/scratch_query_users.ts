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
    const res = await client.query("SELECT id, first_name, last_name, email, role FROM users WHERE email NOT LIKE '%deleted_%'");
    console.log("Users in DB (Active):", JSON.stringify(res.rows, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
