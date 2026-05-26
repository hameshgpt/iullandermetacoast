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
        console.log("=== INSPECTING CARRIERS ===");
        const carriersRes = await client.query("SELECT id, name FROM carriers");
        console.log("CARRIERS:", carriersRes.rows);

        console.log("\n=== INSPECTING DID INVENTORY ===");
        const inventoryRes = await client.query("SELECT id, did_number, carrier_id, did_label, is_active FROM carrier_did_inventory");
        console.log("DID INVENTORY:", inventoryRes.rows);
    } finally {
        client.release();
        await localPool.end();
    }
}

run().catch(console.error);
