const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
        console.log('Migrating commission_status enum...');
        await pool.query(`ALTER TYPE public.commission_status ADD VALUE IF NOT EXISTS 'POST_DATED';`);
        console.log('✅ POST_DATED added to commission_status.');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        await pool.end();
    }
}
run();
