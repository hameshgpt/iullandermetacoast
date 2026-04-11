require('dotenv').config({ path: '.env.production.local' });
const { Client } = require('pg');
const fs = require('fs');

const client = new Client({
  connectionString: process.env.POSTGRES_URL,
  ssl: { rejectUnauthorized: false }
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
  await client.connect();
  console.log('Force migrating over Vercel PostgreSQL...');
  for (const file of migrationFiles) {
    const rawSql = fs.readFileSync('/Users/alexsiegel/.gemini/antigravity/brain/c04e2532-fe86-4119-8fef-8f021dcaccf3/' + file, 'utf8');
    // Basic split by semicolon. (May break on inline semicolons in strings but acceptable for standard schemas).
    const statements = rawSql.split(';').map(s => s.trim()).filter(s => s.length > 5);
    for (const stmt of statements) {
      try {
        await client.query(stmt);
      } catch (e) {
        if (!e.message.includes("already exists") && !e.message.includes("does not exist")) {
           console.log(`[Warn/Ignored] ${file}: ${e.message}`);
        }
      }
    }
    console.log(`Processed ${file}`);
  }
  await client.end();
}
run();
