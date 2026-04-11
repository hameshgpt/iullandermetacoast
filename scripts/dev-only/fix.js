const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function fix() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
    const client = await pool.connect();
    try {
        await client.query('ALTER TABLE lead_sources ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;');
        console.log("Added sort_order.");
    } catch(e) {
        console.error(e);
    } finally {
        client.release();
        await pool.end();
    }
}
fix();
