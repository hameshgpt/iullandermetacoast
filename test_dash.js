const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
        const { getDashboardSummaryService } = require('./lib/services/dashboards.service.ts');
        // We can't require TS directly like this in Node without ts-node or transpiling.
        // Instead, let's just use Next.js local server or ts-node.
    } catch(e) { console.error(e); }
    await client.end();
}
run();
