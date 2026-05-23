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
    const userRes = await client.query("SELECT id, first_name, last_name, email, role, status, organization_id FROM users WHERE email = $1", ['admin@metacoastinsurance.com']);
    console.log("LOGGED IN USER:", JSON.stringify(userRes.rows, null, 2));

    // Also let's query the memberships for this user to check membership_role!
    const memberRes = await client.query("SELECT * FROM organization_memberships WHERE user_id = $1", [userRes.rows[0]?.id]);
    console.log("MEMBERSHIPS:", JSON.stringify(memberRes.rows, null, 2));
  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
