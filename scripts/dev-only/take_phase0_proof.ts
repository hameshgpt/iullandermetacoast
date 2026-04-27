import { pool } from '../../lib/db/pool';
import fs from 'fs';

async function main() {
    const tables = [
        'users',
        'leads',
        'clients',
        'applications',
        'policies',
        'policy_commissions',
        'agent_paid_media_facts',
        'agent_paid_media_intelligence'
    ];

    const results: Record<string, number> = {};

    try {
        console.log('Taking Phase 0 Preflight Snapshot...');
        for (const table of tables) {
            const { rows } = await pool.query(`SELECT COUNT(*) as cnt FROM ${table}`);
            results[table] = parseInt(rows[0].cnt, 10);
            console.log(`- ${table}: ${results[table]} rows`);
        }

        fs.writeFileSync('phase0_preflight_snapshot.json', JSON.stringify(results, null, 2));
        console.log('Snapshot written to phase0_preflight_snapshot.json');
    } catch (e) {
        console.error('Error taking snapshot:', e);
    } finally {
        await pool.end();
    }
}

main();
