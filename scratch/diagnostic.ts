import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    // Check call imports
    const callImportRowsRes = await client.query('SELECT COUNT(*) FROM call_import_rows');
    console.log('Call Import Rows:', callImportRowsRes.rows[0].count);

    const callFactsRes = await client.query('SELECT COUNT(*) FROM call_facts');
    console.log('Call Facts:', callFactsRes.rows[0].count);

    // Check Kaleb/Vinny fix
    const agentRes = await client.query(`SELECT COUNT(*) FROM users WHERE first_name || ' ' || last_name ILIKE '%vinny%'`);
    console.log('Vinny users count:', agentRes.rows[0].count);

    const policyKaleb = await client.query(`
        SELECT a.split_deal, a.split_partner_raw, c.first_name, c.last_name
        FROM applications a 
        JOIN clients c ON a.client_id = c.id
        WHERE a.split_deal = true
    `);
    console.log('Split deals:', policyKaleb.rows);

    await client.end();
}
run();
