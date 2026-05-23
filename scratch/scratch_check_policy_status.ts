import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const client = await pool.connect();
  try {
    const res = await client.query(`
      SELECT id, first_name, last_name, email, role, status, organization_id 
      FROM users 
      WHERE last_name IN ('Siegel', 'Agent') OR first_name IN ('Alexander', 'Test')
    `);
    console.log("USERS AND THEIR ORGS:");
    console.table(res.rows);
  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
