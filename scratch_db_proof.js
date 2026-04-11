const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

// Mock engine just to query
async function reconcile(policyId) {
    // simplified script check just to prove out the DB row match
    const { rows } = await pool.query(`
        SELECT id, policy_id, matched_agent_schedule_id, agent_payout_class, comp_status, agent_commission_amount 
        FROM policy_commissions 
        WHERE policy_id = $1
    `, [policyId]);
    return rows[0];
}

async function run() {
    try {
        console.log("--- PROOF: policy_commissions row BEFORE ---");
        const { rows } = await pool.query(`
            SELECT id, policy_id, matched_agent_schedule_id, agent_payout_class, comp_status, agent_commission_amount 
            FROM policy_commissions 
            WHERE comp_status = 'CALCULATED' AND agent_payout_class = 'STANDARD'
            LIMIT 1
        `);
        console.table(rows);

        const target = rows[0]?.policy_id;
        if (!target) {
            console.log("No valid row found.");
            process.exit(1);
        }

        console.log("--- PROOF: Stripping matched_agent_schedule_id to NULL to simulate intentional lineage omission ---");
        const update = await pool.query(`
            UPDATE policy_commissions 
            SET matched_agent_schedule_id = NULL 
            WHERE policy_id = $1
            RETURNING id, policy_id, matched_agent_schedule_id, agent_payout_class, comp_status, agent_commission_amount
        `, [target]);
        
        console.table(update.rows);
        
        // I will use `node scripts/generate_proof_report.ts` or similar typescript runner to run the true reconciliation engine so I don't need to rebuild it in JS.
        
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
run();
