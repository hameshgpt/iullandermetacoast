import { sql } from '@vercel/postgres';
import { config } from 'dotenv';
config({ path: '.env.local' });
async function scan() {
  const users = await sql`SELECT id, name, email FROM users ORDER BY created_at ASC;`;
  console.log("ALL USERS:");
  users.rows.forEach(r => console.log(`${r.name} - ${r.email}`));
}
scan().catch(e => console.error(e));
