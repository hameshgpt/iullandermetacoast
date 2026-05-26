import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const namesToCheck = [
  'Alex Montague',
  'Vincent Byron',
  'Charleston Wade',
  'Cliff Myrtil',
  'John Buckley',
  'Kaleb Ferguson',
  'Nixon Pierre',
  'DJ Belly',
  'Wes St Fleur'
];

async function run() {
  const client = await pool.connect();
  try {
    for (const name of namesToCheck) {
      const [first, ...rest] = name.split(' ');
      const last = rest.join(' ');
      const res = await client.query(
        "SELECT id, first_name, last_name, email, role FROM users WHERE first_name ILIKE $1 OR last_name ILIKE $2",
        [`%${first}%`, `%${last || first}%`]
      );
      console.log(`Checking "${name}":`, res.rows.map(r => `${r.first_name} ${r.last_name} (${r.id})`));
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(console.error);
