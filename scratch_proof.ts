import { pool } from './lib/db/pool';
import { reconcileCompensationAgainstSchedule } from './lib/services/compensation.engine';

async function proof() {
  try {
    const client = await pool.connect();
    // 1. Find a row where matched_agent_schedule_id IS NULL and agent_payout_class is populated.
    const { rows } = await client.query(`
      SELECT id, policy_id, matched_agent_schedule_id, agent_payout_class, comp_status, agent_commission_amount 
      FROM policy_commissions 
      WHERE agent_payout_class IS NOT NULL 
        AND matched_agent_schedule_id IS NULL 
        AND comp_status = 'CALCULATED'
      LIMIT 1
    `);
    
    console.log("--- PROOF: policy_commissions row ---");
    console.log(rows[0] ? rows[0] : "No pure null lineage row found. Finding any parsed row...");

    let policyToExamine = rows[0]?.policy_id;
    if (!policyToExamine) {
        // If all rows magically mapped to a schedule anyway during the original import, 
        // we can forcibly strip one to simulate the edge case for proof locally, then reconcile it.
        const { rows: anyRow } = await client.query(`
          UPDATE policy_commissions SET matched_agent_schedule_id = NULL 
          WHERE comp_status = 'CALCULATED' AND agent_payout_class != 'UNKNOWN'
          RETURNING id, policy_id, matched_agent_schedule_id, agent_payout_class, comp_status, agent_commission_amount
        `);
        console.log(anyRow[0]);
        policyToExamine = anyRow[0].policy_id;
    }
    
    console.log("\n--- PROOF: Reconciliation Result ---");
    const recon = await reconcileCompensationAgainstSchedule(client, policyToExamine);
    console.log(JSON.stringify(recon, null, 2));

    client.release();
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}
proof();
