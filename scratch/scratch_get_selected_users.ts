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
      WHERE (first_name = 'Alexander' AND last_name = 'Siegel')
         OR (first_name = 'Test' AND last_name = 'Agent')
         OR (first_name = 'Phase' AND last_name = 'Owner')
    `);
    console.log("SELECTED USERS:");
    console.log(JSON.stringify(res.rows, null, 2));
  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
