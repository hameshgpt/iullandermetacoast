const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
    const client = await pool.connect();
    try {
        await client.query("INSERT INTO lead_sources (name, is_active, sort_order) VALUES ('OTHER', false, 9999) ON CONFLICT (name) DO NOTHING;");
        console.log("SYSTEM 'OTHER' Lead Source definitively initialized (hidden from active selection via is_active=false).");
    } catch(e) {
        console.error(e);
    } finally {
        client.release();
        await pool.end();
    }
}
run();
