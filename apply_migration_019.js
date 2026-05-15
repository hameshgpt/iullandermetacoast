const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function runMigration() {
    const pool = new Pool({
        connectionString: process.env.DATABASE_URL,
    });

    try {
        const sqlPath = path.join(__dirname, 'migrations', '019_phase14_1_scale_hardening.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log('Applying migration 019_phase14_1_scale_hardening.sql...');
        await pool.query(sql);
        console.log('Migration applied successfully.');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await pool.end();
    }
}

runMigration();
