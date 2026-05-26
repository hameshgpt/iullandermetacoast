import { config } from 'dotenv';
config({ path: '.env.local' });
import { Pool } from 'pg';

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const aliases = [
  // American General / AIG
  { carrierId: "b3fc927c-2562-4b83-925f-62af28700b7f", alias: "american-general" },
  { carrierId: "b3fc927c-2562-4b83-925f-62af28700b7f", alias: "aig" },
  { carrierId: "b3fc927c-2562-4b83-925f-62af28700b7f", alias: "american general" },
  
  // American Income Life
  { carrierId: "8530b4a7-7612-4e69-a91c-d6b98aafbaab", alias: "american-income-life" },
  { carrierId: "8530b4a7-7612-4e69-a91c-d6b98aafbaab", alias: "ail" },
  { carrierId: "8530b4a7-7612-4e69-a91c-d6b98aafbaab", alias: "american income" },
  
  // TruStage
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", alias: "trustage" },
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", alias: "tru stage" },
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", alias: "cmfg" },
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", alias: "cuna mutual" },
  
  // Colonial Penn
  { carrierId: "b34f8472-b23c-46e8-8fac-d661f19d1b92", alias: "colonial-penn" },
  { carrierId: "b34f8472-b23c-46e8-8fac-d661f19d1b92", alias: "colonial penn" },
  
  // Lincoln Heritage
  { carrierId: "88d50f72-eea3-47b4-87f0-d6411818d3f6", alias: "lincoln-heritage" },
  { carrierId: "88d50f72-eea3-47b4-87f0-d6411818d3f6", alias: "lincoln heritage" },
  
  // Liberty Bankers
  { carrierId: "50f903b8-96ae-47a5-be58-01a34b1e4393", alias: "liberty-bankers" },
  { carrierId: "50f903b8-96ae-47a5-be58-01a34b1e4393", alias: "liberty bankers" },
  
  // Bankers Life
  { carrierId: "400102cf-13fd-46e6-b309-d239e3d6c3b8", alias: "bankers-life" },
  { carrierId: "400102cf-13fd-46e6-b309-d239e3d6c3b8", alias: "bankers life" },
  
  // Pacific Life
  { carrierId: "31cdd68c-489b-4756-b517-9c2a7b238301", alias: "pacific-life" },
  { carrierId: "31cdd68c-489b-4756-b517-9c2a7b238301", alias: "pacific life" },
  
  // American Amicable
  { carrierId: "6587d6f0-e09a-49ac-a6f8-ccc2ba79291f", alias: "american-amicable" },
  { carrierId: "6587d6f0-e09a-49ac-a6f8-ccc2ba79291f", alias: "american amicable" },
  
  // Globe Life
  { carrierId: "34b678fb-70c5-4417-bb99-332e010f4b4b", alias: "globe-life" },
  { carrierId: "34b678fb-70c5-4417-bb99-332e010f4b4b", alias: "globe life" },
  
  // Transamerica
  { carrierId: "ca2fb3b4-9d1e-47f1-b836-f7b20f95e431", alias: "transamerica" },
  { carrierId: "ca2fb3b4-9d1e-47f1-b836-f7b20f95e431", alias: "trans america" },
  
  // Primerica
  { carrierId: "aaae78cb-afa1-4334-b140-2562f9d58790", alias: "primerica" },
  
  // Foresters
  { carrierId: "b5901fa2-3411-43fa-8586-4fff78cd5507", alias: "foresters" },
  { carrierId: "b5901fa2-3411-43fa-8586-4fff78cd5507", alias: "forester" }
];

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== CREATING ALIASES SCHEMA ===");
    
    await client.query('BEGIN');

    // 1. Create table
    await client.query(`
      CREATE TABLE IF NOT EXISTS paid_media_carrier_aliases (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          carrier_id UUID NOT NULL REFERENCES carriers(id) ON DELETE CASCADE,
          alias VARCHAR NOT NULL UNIQUE,
          is_active BOOLEAN NOT NULL DEFAULT true,
          confidence_weight NUMERIC NOT NULL DEFAULT 1.0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    console.log("Table paid_media_carrier_aliases created successfully.");

    // 2. Insert aliases
    for (const a of aliases) {
      await client.query(`
        INSERT INTO paid_media_carrier_aliases (carrier_id, alias)
        VALUES ($1, $2)
        ON CONFLICT (alias) DO NOTHING
      `, [a.carrierId, a.alias]);
    }
    console.log(`Inserted ${aliases.length} carrier aliases.`);

    await client.query('COMMIT');
    console.log("Aliases schema migration completed successfully!");

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Migration failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
