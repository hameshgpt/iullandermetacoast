const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function verify() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });
    try {
        let cols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'users'`);
        console.log(cols.rows.map(r => r.column_name).join(', '));
    } finally {
        await pool.end();
    }
}
verify();
