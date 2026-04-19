require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: process.env.POSTGRES_URL || process.env.POSTGRES_URL_NO_SSL,
  ssl: false
});

const migrationFiles = [
  'mcf_migration_pack_v1.sql',
  'mcf_migration_pack_v2.sql',
  'mcf_migration_pack_v2_1.sql',
  'mcf_migration_pack_v3.sql',
  'mcf_migration_pack_v3_1.sql',
  'mcf_migration_pack_v3_1_patch.sql',
  'mcf_migration_pack_v3_2_underwriting.sql',
  'mcf_migration_pack_v4_auth.sql',
  'mcf_migration_pack_v5_storage.sql',
  'mcf_migration_pack_v6_recruiting.sql',
  'mcf_migration_pack_v6_1_rate_limits.sql'
];

async function run() {
  try {
    await client.connect();
    console.log('Connected to Neon successfully!');
    for (const file of migrationFiles) {
      console.log('Running ' + file);
      try {
        const sql = fs.readFileSync('/Users/alexsiegel/.gemini/antigravity/brain/c04e2532-fe86-4119-8fef-8f021dcaccf3/' + file, 'utf8');
        await client.query(sql);
        console.log('Success: ' + file);
      } catch (e) {
        console.error('Error in ' + file + ':', e.message);
      }
    }
    await client.end();
  } catch (err) {
    console.error('Fatal connection error: ', err.message);
  }
}

run().then(() => process.exit(0));
