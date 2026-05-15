const fs = require('fs');
const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const sql = fs.readFileSync(path.join(__dirname, 'migrations', '016_comp_review_actions.sql'), 'utf-8');
    
    try {
        await pool.query(sql);
        console.log('✅ Migration 016 applied successfully.');
    } catch (e) {
        console.error('❌ Migration failed:', e);
    } finally {
        await pool.end();
    }
}
run();
