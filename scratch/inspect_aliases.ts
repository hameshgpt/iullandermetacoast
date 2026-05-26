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
        console.log("=== INSPECTING CARRIER ALIASES ===");
        const aliasesRes = await client.query("SELECT * FROM paid_media_carrier_aliases");
        console.log("ALIASES IN DB:", aliasesRes.rows);
    } finally {
        client.release();
        await localPool.end();
    }
}

run().catch(console.error);
