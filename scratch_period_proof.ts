import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function runTest(period: string) {
    let dateClauseFacts = '';
    let dateClauseApps = '';
    let dateClauseComms = '';
    
    if (period === 'day') {
        dateClauseFacts += ` AND attribution_date >= current_date`;
        dateClauseApps += ` AND submission_date >= current_date`;
        dateClauseComms += ` AND pc.created_at >= current_date`;
    } else if (period === 'week') {
        dateClauseFacts += ` AND attribution_date >= date_trunc('week', current_date)`;
        dateClauseApps += ` AND submission_date >= date_trunc('week', current_date)`;
        dateClauseComms += ` AND pc.created_at >= date_trunc('week', current_date)`;
    } else if (period === 'month') {
        dateClauseFacts += ` AND attribution_date >= date_trunc('month', current_date)`;
        dateClauseApps += ` AND submission_date >= date_trunc('month', current_date)`;
        dateClauseComms += ` AND pc.created_at >= date_trunc('month', current_date)`;
    }

    const query = `
        WITH AgentFacts AS (
            SELECT 
                SUM(spend_attributed) as spend_attributed,
                SUM(qualified_calls_attributed) as qualified_calls_attributed
            FROM agent_paid_media_facts
            WHERE 1=1 ${dateClauseFacts}
        )
        SELECT * FROM AgentFacts;
    `;
    const client = await pool.connect();
    try {
        const { rows } = await client.query(query);
        console.log(`[Period: ${period}] Spend: $${rows[0].spend_attributed || 0}, Qual Calls: ${rows[0].qualified_calls_attributed || 0}`);
    } finally {
        client.release();
    }
}

async function run() {
  await runTest('all');
  await runTest('month');
  await runTest('week');
  await runTest('day');
  process.exit(0);
}
run();
