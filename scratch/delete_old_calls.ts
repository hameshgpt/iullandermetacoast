import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
        await client.query('BEGIN');
        
        const cfRes = await client.query('SELECT COUNT(*) as c FROM call_facts');
        const countBefore = cfRes.rows[0].c;

        await client.query('DELETE FROM call_import_batches WHERE id = $1', ['4761bed5-0054-44f1-8013-8a94338596f0']);
        // The foreign key ON DELETE CASCADE will handle rows, facts, spend allocations

        const cfRes2 = await client.query('SELECT COUNT(*) as c FROM call_facts');
        const countAfter = cfRes2.rows[0].c;

        await client.query('COMMIT');
        console.log(`Deleted old sample data. call_facts went from ${countBefore} to ${countAfter}`);
        
        fs.writeFileSync('scratch/prior_sample_call_data_isolation_proof.json', JSON.stringify({
            action: 'DELETED_PRIOR_SAMPLE_DATA',
            batch_id: '4761bed5-0054-44f1-8013-8a94338596f0',
            call_facts_before: parseInt(countBefore),
            call_facts_after: parseInt(countAfter),
            status: 'CLEAN_ENVIRONMENT_READY'
        }, null, 2));

    } catch(e) {
        await client.query('ROLLBACK');
        console.error(e);
    } finally {
        await client.end();
    }
}
run();
