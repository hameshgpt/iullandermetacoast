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
        console.log("=== INSPECTING STALE PHASE 49 CARRIER DETAILS ===");
        const cRes = await client.query("SELECT * FROM carriers WHERE name LIKE '%Phase 49%' LIMIT 5");
        console.log("CARRIERS MATCHING Phase 49:", cRes.rows);

        if (cRes.rows.length > 0) {
            const ids = cRes.rows.map(r => r.id);
            const invRes = await client.query("SELECT * FROM carrier_did_inventory WHERE carrier_id = ANY($1)", [ids]);
            console.log("DID INVENTORY REFERENCING THEM:", invRes.rows);
        }
    } finally {
        client.release();
        await localPool.end();
    }
}

run().catch(console.error);
