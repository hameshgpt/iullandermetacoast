const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function applyMigration() {
  const client = await pool.connect();
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'migrations', '014_agency_invites_and_shadow.sql'), 'utf8');
    await client.query(sql);
    console.log('Migration 014 applied successfully.');
  } catch (err) {
    console.error('Error applying migration:', err);
  } finally {
    client.release();
    pool.end();
  }
}

applyMigration();
