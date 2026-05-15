const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function applyMigration() {
  const sqlPath = path.join(__dirname, 'migrations', '026_phase18_1_search_indexes.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  try {
    await pool.query('BEGIN');
    console.log('Applying Migration 026 (Phase 18.1 Search Indexes)...');
    await pool.query(sql);
    await pool.query('COMMIT');
    console.log('Migration 026 applied successfully.');
  } catch (error) {
    await pool.query('ROLLBACK');
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    pool.end();
  }
}

applyMigration();
