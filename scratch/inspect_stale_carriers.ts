import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
(process.env as any).NODE_ENV = 'production';

import { Pool } from 'pg';
const connectionString = (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING)?.trim().replace(/^"|"$/g, '');
const localPool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await localPool.connect();
    try {
        console.log("=== STALE PHASE 49 CARRIERS ===");
        const staleCarriers = await client.query("SELECT id, name FROM carriers WHERE name LIKE '%Phase 49%' OR name LIKE '%Test Carrier%' OR name LIKE '%Pilot%'");
        console.log(`Found ${staleCarriers.rows.length} stale carriers.`);
        console.log("SAMPLE STALE CARRIERS:", staleCarriers.rows.slice(0, 10));

        console.log("\n=== STALE ALIASES IN DB ===");
        const staleAliases = await client.query(`
            SELECT a.id, a.alias, a.carrier_id, c.name as carrier_name
            FROM paid_media_carrier_aliases a
            JOIN carriers c ON a.carrier_id = c.id
            WHERE c.name LIKE '%Phase 49%' OR c.name LIKE '%Test Carrier%' OR c.name LIKE '%Pilot%'
        `);
        console.log(`Found ${staleAliases.rows.length} stale aliases.`);
        console.log("SAMPLE STALE ALIASES:", staleAliases.rows.slice(0, 20));
    } finally {
        client.release();
        await localPool.end();
    }
}

run().catch(console.error);
