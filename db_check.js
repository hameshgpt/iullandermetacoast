const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function run() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
    });
    await client.connect();
    const res = await client.query("SELECT id, email, role, first_name FROM users ORDER BY created_at DESC LIMIT 10;");
    console.log(JSON.stringify(res.rows, null, 2));
    await client.end();
}
run();
