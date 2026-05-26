import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const counts: Record<string, any> = {};
    
    // Helper to get count safely
    async function getCount(table: string) {
        try {
            const res = await client.query(`SELECT COUNT(*) FROM ${table}`);
            return parseInt(res.rows[0].count);
        } catch (e) {
            return `ERROR: ${e.message}`;
        }
    }

    counts.users = await getCount('users');
    counts.user_aliases = await getCount('user_aliases');
    counts.call_source_registry = await getCount('call_source_registry');
    counts.call_import_rows = await getCount('call_import_rows');
    counts.call_facts = await getCount('call_facts');
    counts.call_spend_allocations = await getCount('call_spend_allocations');
    counts.carrier_imports = await getCount('carrier_imports');
    counts.carrier_import_rows = await getCount('carrier_import_rows');
    counts.policies = await getCount('policies');
    counts.deals = await getCount('deals');
    counts.applications = await getCount('applications');

    console.log(JSON.stringify(counts, null, 2));

    await client.end();
}

run().catch(console.error);
