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
        const carriers = await client.query("SELECT id, name FROM carriers");
        console.log("CARRIERS IN DB:", carriers.rows);

        const inventory = await client.query("SELECT did_number, did_number_normalized, carrier_id, did_label FROM carrier_did_inventory");
        console.log("DID INVENTORY IN DB:", inventory.rows);

        const mappings = await client.query("SELECT id, campaign_id, campaign_name, carrier_id, status FROM paid_media_campaign_mappings");
        console.log("CAMPAIGN MAPPINGS IN DB:", mappings.rows);

        const userCount = await client.query("SELECT COUNT(*) FROM users");
        console.log("USER COUNT IN DB:", userCount.rows[0].count);

        const aliases = await client.query("SELECT id, alias_name, user_id FROM agent_dialer_aliases");
        console.log("AGENT ALIASES IN DB:", aliases.rows);

        const memberships = await client.query("SELECT user_id, organization_id, is_primary, is_active FROM organization_memberships");
        console.log("ORGANIZATION MEMBERSHIPS IN DB:", memberships.rows);
    } finally {
        client.release();
        await localPool.end();
    }
}

run().catch(console.error);
