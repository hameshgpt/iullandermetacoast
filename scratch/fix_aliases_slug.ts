import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

const aliasesData = [
  // American General AIG
  { carrierId: "b3fc927c-2562-4b83-925f-62af28700b7f", slug: "american-general", alias: "american-general" },
  { carrierId: "b3fc927c-2562-4b83-925f-62af28700b7f", slug: "american-general", alias: "aig" },
  { carrierId: "b3fc927c-2562-4b83-925f-62af28700b7f", slug: "american-general", alias: "american general" },
  
  // American Income Life
  { carrierId: "8530b4a7-7612-4e69-a91c-d6b98aafbaab", slug: "american-income-life", alias: "american-income-life" },
  { carrierId: "8530b4a7-7612-4e69-a91c-d6b98aafbaab", slug: "american-income-life", alias: "ail" },
  { carrierId: "8530b4a7-7612-4e69-a91c-d6b98aafbaab", slug: "american-income-life", alias: "american income" },
  
  // TruStage
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", slug: "trustage", alias: "trustage" },
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", slug: "trustage", alias: "tru stage" },
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", slug: "trustage", alias: "cmfg" },
  { carrierId: "85d69273-631c-4d15-a401-aa8487d5895c", slug: "trustage", alias: "cuna mutual" },
  
  // Colonial Penn
  { carrierId: "b34f8472-b23c-46e8-8fac-d661f19d1b92", slug: "colonial-penn", alias: "colonial-penn" },
  { carrierId: "b34f8472-b23c-46e8-8fac-d661f19d1b92", slug: "colonial-penn", alias: "colonial penn" },
  
  // Lincoln Heritage
  { carrierId: "88d50f72-eea3-47b4-87f0-d6411818d3f6", slug: "lincoln-heritage", alias: "lincoln-heritage" },
  { carrierId: "88d50f72-eea3-47b4-87f0-d6411818d3f6", slug: "lincoln-heritage", alias: "lincoln heritage" },
  
  // Liberty Bankers
  { carrierId: "50f903b8-96ae-47a5-be58-01a34b1e4393", slug: "liberty-bankers", alias: "liberty-bankers" },
  { carrierId: "50f903b8-96ae-47a5-be58-01a34b1e4393", slug: "liberty-bankers", alias: "liberty bankers" },
  
  // Bankers Life
  { carrierId: "400102cf-13fd-46e6-b309-d239e3d6c3b8", slug: "bankers-life", alias: "bankers-life" },
  { carrierId: "400102cf-13fd-46e6-b309-d239e3d6c3b8", slug: "bankers-life", alias: "bankers life" },
  
  // Pacific Life
  { carrierId: "31cdd68c-489b-4756-b517-9c2a7b238301", slug: "pacific-life", alias: "pacific-life" },
  { carrierId: "31cdd68c-489b-4756-b517-9c2a7b238301", slug: "pacific-life", alias: "pacific life" },
  
  // American Amicable
  { carrierId: "6587d6f0-e09a-49ac-a6f8-ccc2ba79291f", slug: "american-amicable", alias: "american-amicable" },
  { carrierId: "6587d6f0-e09a-49ac-a6f8-ccc2ba79291f", slug: "american-amicable", alias: "american amicable" },
  
  // Globe Life
  { carrierId: "34b678fb-70c5-4417-bb99-332e010f4b4b", slug: "globe-life", alias: "globe-life" },
  { carrierId: "34b678fb-70c5-4417-bb99-332e010f4b4b", slug: "globe-life", alias: "globe life" },
  
  // Transamerica
  { carrierId: "ca2fb3b4-9d1e-47f1-b836-f7b20f95e431", slug: "transamerica", alias: "transamerica" },
  { carrierId: "ca2fb3b4-9d1e-47f1-b836-f7b20f95e431", slug: "transamerica", alias: "trans america" },
  
  // Primerica
  { carrierId: "aaae78cb-afa1-4334-b140-2562f9d58790", slug: "primerica", alias: "primerica" },
  
  // Foresters
  { carrierId: "b5901fa2-3411-43fa-8586-4fff78cd5507", slug: "foresters", alias: "foresters" },
  { carrierId: "b5901fa2-3411-43fa-8586-4fff78cd5507", slug: "foresters", alias: "forester" }
];

async function run() {
  const client = await pool.connect();
  try {
    console.log("=== ADDING SLUG COLUMN TO ALIASES ===");
    await client.query('BEGIN');

    // 1. Add slug column if it does not exist
    await client.query(`
      ALTER TABLE paid_media_carrier_aliases
      ADD COLUMN IF NOT EXISTS slug VARCHAR;
    `);
    console.log("Column 'slug' checked/added to paid_media_carrier_aliases.");

    // 2. Clear old aliases and insert updated aliases with slugs
    await client.query(`DELETE FROM paid_media_carrier_aliases`);
    console.log("Cleared old aliases.");

    for (const a of aliasesData) {
      await client.query(`
        INSERT INTO paid_media_carrier_aliases (carrier_id, slug, alias, is_active, confidence_weight)
        VALUES ($1, $2, $3, true, 1.0)
        ON CONFLICT (alias) DO NOTHING
      `, [a.carrierId, a.slug, a.alias]);
    }
    console.log(`Inserted ${aliasesData.length} carrier aliases with slugs.`);

    await client.query('COMMIT');
    console.log("Aliases slug updates completed successfully!");

    // Verify
    const verify = await client.query(`SELECT * FROM paid_media_carrier_aliases LIMIT 5`);
    console.log("Verification sample:", verify.rows);

  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error("Migration failed:", error);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
