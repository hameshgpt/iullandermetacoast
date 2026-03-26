const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config({ path: '.env.production.local' });

async function checkEmails() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        const users = await pool.query(`SELECT id, email, role FROM users`);
        console.log('--- USERS ---');
        users.rows.forEach(u => console.log(`${u.id} | ${u.email} | ${u.role}`));

        const clients = await pool.query(`SELECT id, email FROM clients`);
        console.log('\\n--- CLIENTS ---');
        clients.rows.forEach(c => console.log(`${c.id} | ${c.email}`));

        const apps = await pool.query(`SELECT id, client_id, agent_id FROM applications`);
        console.log('\\n--- APPLICATIONS ---');
        apps.rows.forEach(a => console.log(`${a.id} | Client: ${a.client_id} | Agent: ${a.agent_id}`));

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await pool.end();
    }
}
checkEmails();
