require('dotenv').config({ path: '.env.local' });
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migrate() {
    const client = await pool.connect();
    try {
        const sql = fs.readFileSync(path.join(__dirname, 'migrations', '037_phase31_chargeback_accounting.sql'), 'utf-8');
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('COMMIT');
        console.log("MIGRATION COMPLETE");
    } catch(e) {
        await client.query('ROLLBACK');
        console.error("MIGRATION FAILED", e);
    } finally {
        client.release();
        await pool.end();
        process.exit(0);
    }
}
migrate();
