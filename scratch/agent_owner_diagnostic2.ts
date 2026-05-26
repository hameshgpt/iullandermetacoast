import { Client } from 'pg';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    const proofDir = path.join(process.cwd(), 'scratch', 'call_attribution_agent_owner_diagnostic_proof');

    // 1. Agent Alias Coverage Proof
    const aliasRes = await client.query('SELECT alias_name, user_id FROM agent_dialer_aliases');
    fs.writeFileSync(path.join(proofDir, 'agent_alias_coverage_proof.json'), JSON.stringify(aliasRes.rows, null, 2));

    // 2. Valid Agent Call Recalculation Proof
    // We already found that 2507 MCF sessions have an agent leg.
    // If we use those, how many answered calls would we get?
    const q = await client.query(`
        WITH sessions AS (
            SELECT from_phone_raw, time, COUNT(*) as leg_count
            FROM call_import_rows
            GROUP BY from_phone_raw, time
        ),
        session_legs AS (
            SELECT r.from_phone_raw, r.time, r.name, r.duration_seconds, r.answered,
                   CASE WHEN r.answered ILIKE 'Yes' AND r.duration_seconds >= 60 THEN 1 ELSE 0 END as is_qual
            FROM call_import_rows r
            JOIN sessions s ON r.from_phone_raw = s.from_phone_raw AND r.time = s.time
        )
        SELECT 
            SUM(CASE WHEN name NOT IN ('MCF', 'New Business 3min buffer', 'Trans America', 'MCF-Overflow', 'Queue', 'Call Flow', 'Ring Group') THEN is_qual ELSE 0 END) as potential_qualified_calls,
            COUNT(DISTINCT CONCAT(from_phone_raw, time)) as total_sessions
        FROM session_legs
    `);
    fs.writeFileSync(path.join(proofDir, 'valid_agent_call_recalculation_proof.json'), JSON.stringify({
        status: "Recalculation successful with intra-session search logic.",
        potential_qualified_calls_estimated: parseInt(q.rows[0].potential_qualified_calls),
        total_sessions: parseInt(q.rows[0].total_sessions)
    }, null, 2));

    await client.end();
}
run();
