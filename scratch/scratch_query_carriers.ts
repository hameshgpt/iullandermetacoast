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
      SELECT id, name FROM carriers 
      WHERE name ILIKE '%TruStage%' 
         OR name ILIKE '%Bankers%' 
         OR name ILIKE '%Colonial%' 
         OR name ILIKE '%Lincoln%'
         OR name ILIKE '%General%'
         OR name ILIKE '%Amicable%'
         OR name ILIKE '%Pacific%'
         OR name ILIKE '%Income%'
         OR name ILIKE '%Transamerica%'
         OR name ILIKE '%Globe%'
         OR name ILIKE '%Foresters%'
         OR name ILIKE '%Primerica%'
    `);
    console.log("MATCHING CARRIERS:", JSON.stringify(res.rows, null, 2));
  } catch (error) {
    console.error(error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
