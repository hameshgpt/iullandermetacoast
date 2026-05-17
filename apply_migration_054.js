const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.production.local' });

async function apply() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    try {
        const sql = fs.readFileSync(path.join(__dirname, 'migrations', '054_agency_owner_comp_controls.sql'), 'utf8');
        await pool.query(sql);
        console.log('Migration 054 applied successfully!');
    } catch (e) {
        console.error('Error applying migration:', e);
    } finally {
        await pool.end();
    }
}
apply();
