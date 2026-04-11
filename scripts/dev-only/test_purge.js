const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env.production.local' });
async function r() {
 const pool = new Pool({ connectionString: process.env.DATABASE_URL });
 const users = await pool.query("SELECT id, email, first_name, last_name FROM users WHERE email LIKE '%@example.com' OR first_name ILIKE '%test%' OR first_name ILIKE '%fake%'");
 console.log('Users to purge:', users.rows);
 const clients = await pool.query("SELECT id, first_name, last_name FROM clients WHERE first_name ILIKE '%test%' OR first_name ILIKE '%fake%' OR email LIKE '%@example.com'");
 console.log('Clients to purge:', clients.rows);
 process.exit(0);
}
r();
