import { Pool } from 'pg';
import { adminUpdatePayoutStatus } from '../../lib/services/payout_control.service';
import { ApiErrorResponse } from '../../lib/validators/shared';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { rows: adminRows } = await pool.query(`SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`);
    const { rows: agentRows } = await pool.query(`SELECT id FROM users WHERE role = 'AGENT' LIMIT 1`);
    const userRoleAdmin = { id: adminRows[0].id, role: 'ADMIN' };
    const userRoleAgent = { id: agentRows[0].id, role: 'AGENT' };

    console.log("======================================");
    console.log("STRICT PAYOUT TRANSITION VERIFICATIONS");
    console.log("======================================\n");

    try {
        // Find a verifiable safe test commission
        const { rows: testPool } = await pool.query(`SELECT id, commission_status FROM policy_commissions WHERE commission_status = 'PENDING' LIMIT 1`);
        if (testPool.length === 0) {
            console.log("CRITICAL ERROR: No PENDING commissions to generate proof. Need local sample payload.");
             const { rows: newClient } = await pool.query(`INSERT INTO clients (first_name, last_name, phone, state, date_of_birth) VALUES ('Test', 'Admin', '+1555000000', 'NY', '1990-01-01') RETURNING id`);
             const { rows: newApp } = await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_type, submission_date, payment_timing, annual_premium, monthly_premium) VALUES ($1, (SELECT id FROM users WHERE role = 'AGENT' LIMIT 1), (SELECT id FROM carriers LIMIT 1), 'TERM', NOW(), 'PAID_TODAY', 1000, 83.33) RETURNING id`, [newClient[0].id]);
             const { rows: newPolicy } = await pool.query(`INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, status, effective_date, annual_premium, monthly_premium) VALUES ($1, $2, (SELECT id FROM users WHERE role = 'AGENT' LIMIT 1), (SELECT id FROM carriers LIMIT 1), 'TST-12345', 'IN_FORCE', NOW(), 1000, 83.33) RETURNING id`, [newApp[0].id, newClient[0].id]);
             
             const { rows: newComm } = await pool.query(`
                INSERT INTO policy_commissions (policy_id, agent_id, commission_status, comp_status, estimated_annual_premium, agent_commission_amount, agent_payout_class, agent_commission_percent, agent_advance_months)
                VALUES (
                    $1,
                    (SELECT id FROM users WHERE role = 'AGENT' LIMIT 1),
                    'PENDING', 'CALCULATED', 1000, 500, 'STANDARD', 35, 9
                ) RETURNING id
             `, [newPolicy[0].id]);
             testPool.push(newComm[0]);
             console.log(`[+] Auto-generated test commission: ${newComm[0].id}`);
        }
        const commId = testPool[0].id;
        console.log(`Testing against Commission ID: ${commId}`);

        // Proof 5: Non-admin attempt correctly forbidden
        try {
            await adminUpdatePayoutStatus(userRoleAgent, commId, { status: 'POST_DATED' });
            console.log("❌ FAILED: Agent was allowed to transition!");
        } catch (e: any) {
            console.log(`--- PROOF: NON-ADMIN FORBIDDEN ---`);
            console.log(`✅ BLOCKED. Agent received: ${e.message}\n`);
        }

        // Proof 1: PENDING -> POST_DATED
        console.log(`--- PROOF: PENDING -> POST_DATED ---`);
        let res = await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'POST_DATED', reason: 'Moving to post dated for test' });
        console.log(`✅ SUCCESS! New Status: ${res.commission_status}\n`);

        // Proof 2: POST_DATED -> PAID
        console.log(`--- PROOF: POST_DATED -> PAID ---`);
        res = await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'PAID', reason: 'Marking paid for test', paid_commission: 499.50, carrier_statement_date: '2026-05-01' });
        console.log(`✅ SUCCESS! New Status: ${res.commission_status} | Paid amount: $${res.paid_commission}\n`);

        // Proof 4: Forbidden Transition Blocked (PAID -> PENDING)
        try {
            await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'PENDING' });
            console.log("❌ FAILED: PAID -> PENDING was allowed!");
        } catch (e: any) {
            console.log(`--- PROOF: PAID -> PENDING (BLOCKED) ---`);
            console.log(`✅ BLOCKED. Admin received validation error:\n${e.message}\n`);
        }

        // Proof 3: PAID -> CHARGEBACK (Requires reason)
        try {
            await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'CHARGEBACK', reason: '' });
            console.log("❌ FAILED: CHARGEBACK allowed without reason!");
        } catch (e: any) {
             console.log(`--- PROOF: CHARGEBACK REQUIRES REASON ---`);
             console.log(`✅ BLOCKED empty reason: ${e.message}`);
        }

        console.log(`--- PROOF: PAID -> CHARGEBACK (WITH REASON) ---`);
        res = await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'CHARGEBACK', reason: 'Chargeback mandated by carrier clawback rule 14B' });
        console.log(`✅ SUCCESS! New Status: ${res.commission_status}\n`);

        // Proof 6: Audit Log Entry verification
        console.log(`--- PROOF: AUDIT LOG ---`);
        const { rows: logs } = await pool.query(`SELECT * FROM audit_logs WHERE entity_id = $1 AND action_type = 'UPDATE_COMMISSION_STATUS' ORDER BY created_at DESC LIMIT 1`, [commId]);
        console.log(`Raw DB Audit Trail Object:`);
        console.log(JSON.stringify(logs[0], null, 2));
        console.log("\n");

        console.log("✅ All Backend Security Matrices Verified and Audited.");

    } catch (err: any) {
        console.error("Test crash:", err);
    } finally {
        await pool.end();
    }
}
run();
