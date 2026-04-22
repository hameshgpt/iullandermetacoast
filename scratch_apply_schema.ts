import { pool } from './lib/db/pool';

async function run() {
    const client = await pool.connect();
    try {
        await client.query(`
            ALTER TABLE public.agent_paid_media_facts 
            ADD COLUMN IF NOT EXISTS keyword_id character varying(255) DEFAULT 'UNSPECIFIED';

            ALTER TABLE public.agent_paid_media_facts 
            ALTER COLUMN google_customer_id SET DEFAULT 'UNSPECIFIED',
            ALTER COLUMN campaign_id SET DEFAULT 'UNSPECIFIED',
            ALTER COLUMN ad_group_id SET DEFAULT 'UNSPECIFIED';

            ALTER TABLE public.agent_paid_media_facts DROP CONSTRAINT IF EXISTS agent_paid_media_facts_grain_key;
            ALTER TABLE public.agent_paid_media_facts ADD CONSTRAINT agent_paid_media_facts_grain_key UNIQUE (agent_id, attribution_date, google_customer_id, campaign_id, ad_group_id, keyword_id);
        `);
        console.log("Schema applied successfully.");
    } catch (e) {
        console.error(e);
    } finally {
        client.release();
        pool.end();
    }
}

run();
