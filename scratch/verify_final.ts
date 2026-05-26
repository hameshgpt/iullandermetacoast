import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const cir = await client.query('SELECT COUNT(*) as c FROM call_import_rows');
    const cf = await client.query('SELECT COUNT(*) as c FROM call_facts');
    const rs = await client.query('SELECT source_type, COUNT(*) as c FROM call_facts GROUP BY source_type');
    const qCalls = await client.query('SELECT COUNT(*) as c FROM call_facts WHERE is_qualified_call = true');
    const unmatched = await client.query('SELECT COUNT(*) as c FROM call_facts WHERE agent_id IS NULL');
    const matched = await client.query('SELECT COUNT(*) as c FROM call_facts WHERE agent_id IS NOT NULL');
    const csa = await client.query('SELECT SUM(allocated_spend) as c FROM call_spend_allocations');
    const unallocated = await client.query('SELECT SUM(spend_attributed) as c FROM agent_paid_media_facts WHERE agent_id IS NULL');
    
    // Test the dashboard API output directly
    const apiRes = await fetch('http://localhost:3000/api/admin/ad-performance?timeRange=ytd&groupBy=agent', {
        headers: { 'Cookie': 'fake' }
    }).catch(e => null);
    
    const dbTotalSpend = await client.query('SELECT SUM(spend_attributed) as c FROM agent_paid_media_facts');
    const dbCalls = await client.query('SELECT SUM(calls_attributed) as c FROM agent_paid_media_facts');
    const dbQual = await client.query('SELECT SUM(qualified_calls_attributed) as c FROM agent_paid_media_facts');

    console.log({
        raw_legs: cir.rows[0].c,
        reconstructed: cf.rows[0].c,
        sessions: rs.rows,
        qualified: qCalls.rows[0].c,
        matched: matched.rows[0].c,
        unmatched: unmatched.rows[0].c,
        spend_allocated: csa.rows[0].c,
        unallocated_remaining: unallocated.rows[0].c,
        db_total_spend: dbTotalSpend.rows[0].c,
        db_total_calls: dbCalls.rows[0].c,
        db_total_qual: dbQual.rows[0].c
    });

    await client.end();
}
run();
