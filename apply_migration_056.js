require('dotenv').config({ path: '.env.production.local' });
const { Pool } = require('pg');
const fs = require('fs');

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        const sql = fs.readFileSync('migrations/056_comp_payout_templates.sql', 'utf8');
        await pool.query(sql);

        console.log("Migration 056 applied successfully.");
    } catch (e) {
        console.error(e);
    } finally {
        await pool.end();
    }
}
run();
