import { Pool } from 'pg';
import { reconcileCompensationAgainstSchedule } from '../../lib/services/compensation.engine';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    console.log("Starting Automated Semantic Regression Proof...");
    const policyId = '9aa5215a-f3b9-40bc-944d-e1485320f337'; // A known valid policy 
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        // FORCE internal state to NULL lineage exactly as described in the requirements:
        // - matched_agent_schedule_id = null
        // - agent_payout_class = STANDARD
        // - agent_commission_percent = 35
        // - agent_advance_months = 9
        // - agent_commission_amount = 211.37
        await client.query(`
            UPDATE policy_commissions 
            SET matched_agent_schedule_id = NULL,
                agent_payout_class = 'STANDARD',
                agent_commission_percent = 35,
                agent_advance_months = 9,
                agent_commission_amount = 211.37
            WHERE policy_id = $1
        `, [policyId]);

        console.log("1. Forced exact database test scenario (NULL lineage, STANDARD class).");

        // Now run the reconciliation
        console.log("2. Running Engine Reconciliation...");
        const result = await reconcileCompensationAgainstSchedule(client, policyId);

        console.log("=== ACTUAL RESULT ===");
        console.dir(result, { depth: null });
        
        if (result.status === 'MATCH' && !result.is_divergent) {
            console.log("\n[SUCCESS] null-lineage properly reconciles as MATCH under absolute mathematical parity.");
            process.exit(0);
        } else {
            console.error("\n[FAILED] Engine still incorrectly flagged divergence despite mathematical parity.");
            process.exit(1);
        }

    } catch (e) {
        console.error("Test Exception:", e);
        process.exit(1);
    } finally {
        await client.query('ROLLBACK'); // Always rollback so we don't bleed test fixture out of bounds
        client.release();
    }
}
run();
