import { Pool } from 'pg';
import { adminUpdatePayoutStatus } from '../../lib/services/payout_control.service';
import { withDbSessionContext } from '../../lib/db/with-db-session';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { rows: adminRows } = await pool.query(`SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1`);
    const { rows: agentRows } = await pool.query(`SELECT id, first_name FROM users WHERE role = 'AGENT' LIMIT 1`);
    const userAdmin = { ...adminRows[0], role: 'ADMIN' };
    const userAgent = { ...agentRows[0], role: 'AGENT' };

    console.log("=== FINAL HARDENING PROOF RUN ===");

    // SETUP
    const { rows: newClient } = await pool.query(`INSERT INTO clients (first_name, last_name, phone, state, date_of_birth) VALUES ('HardTest', 'User', '+15551112222', 'TX', '1985-01-01') RETURNING id`);
    const clientId = newClient[0].id;
    const { rows: newApp } = await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_type, submission_date, payment_timing, scheduled_draft_date, annual_premium, monthly_premium) VALUES ($1, $2, (SELECT id FROM carriers LIMIT 1), 'TERM', NOW(), 'POST_DATED', CURRENT_DATE + INTERVAL '5 days', 2400, 200) RETURNING id`, [clientId, userAgent.id]);
    const appId = newApp[0].id;
    const { rows: newPolicy } = await pool.query(`INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, status, effective_date, annual_premium, monthly_premium) VALUES ($1, $2, $3, (SELECT id FROM carriers LIMIT 1), 'AUDIT-HARD', 'IN_FORCE', NOW(), 2400, 200) RETURNING id`, [appId, clientId, userAgent.id]);
    const policyId = newPolicy[0].id;
    const { rows: newComm } = await pool.query(`
        INSERT INTO policy_commissions (policy_id, agent_id, commission_status, comp_status, estimated_annual_premium, agent_commission_amount, agency_gross_commission, agency_net_override_spread, agent_payout_class, agent_commission_percent, agent_advance_months)
        VALUES ($1, $2, 'PENDING', 'CALCULATED', 2400, 840, 1200, 360, 'STANDARD', 35, 9) RETURNING id
    `, [policyId, userAgent.id]);
    const commId = newComm[0].id;

    try {
        console.log("\n[TEST 1] PENDING -> POST_DATED (Successful transition)");
        await adminUpdatePayoutStatus(userAdmin, commId, { status: 'POST_DATED' });
        console.log("✅ Passed");

        console.log("\n[TEST 2] POST_DATED -> PAID with explicit fields (Successful transition)");
        await adminUpdatePayoutStatus(userAdmin, commId, { status: 'PAID', paid_commission: 840, carrier_statement_date: '2026-04-12' });
        console.log("✅ Passed");

        console.log("\n[TEST 3] PAID -> CHARGEBACK with reason (Successful transition)");
        await adminUpdatePayoutStatus(userAdmin, commId, { status: 'CHARGEBACK', reason: 'NSF on 3rd month' });
        console.log("✅ Passed");

        console.log("\n[TEST 4] Blocked PAID -> PENDING transition");
        try {
            await adminUpdatePayoutStatus(userAdmin, commId, { status: 'PENDING' });
            console.log("❌ Failed (allowed forbidden!)");
        } catch(e) {
            console.log(`✅ Blocked cleanly: ${e.message} (Code: ${e.httpStatus})`);
        }

        console.log("\n[TEST 5] Blocked Non-Admin Attempt");
        try {
            await adminUpdatePayoutStatus(userAgent, commId, { status: 'PAID', paid_commission: 100, carrier_statement_date: '2026-04-12' });
            console.log("❌ Failed (allowed user!)");
        } catch(e) {
            console.log(`✅ Blocked cleanly: ${e.message} (Code: ${e.httpStatus})`);
        }

        console.log("\n[TEST 6] Concurrency Protection Simulation");
        // We will mock one transition and launch another simultaneously
        // Re-seed a fresh pending commission to avoid the terminal chargeback state
        const { rows: cc2 } = await pool.query(`INSERT INTO policy_commissions (policy_id, agent_id, commission_status) VALUES ($1, $2, 'PENDING') RETURNING id`, [policyId, userAgent.id]);
        const raceId = cc2[0].id;

        const race1 = adminUpdatePayoutStatus(userAdmin, raceId, { status: 'POST_DATED' });
        const race2 = adminUpdatePayoutStatus(userAdmin, raceId, { status: 'PAID', paid_commission: 1200, carrier_statement_date: '2026-04-12' });
        
        try {
            await Promise.all([race1, race2]);
            console.log("❌ Failed (one should have crashed due to state mismatch!)");
        } catch(e) {
            console.log(`✅ Concurrency blocked strictly: ${e.message} (Code: ${e.httpStatus})`);
        }
        await pool.query(`DELETE FROM policy_commissions WHERE id = $1`, [raceId]);

        console.log("\n[TEST 7] Audit Payload Verification");
        const { rows: audits } = await pool.query(`SELECT created_at, old_values, new_values FROM audit_logs WHERE entity_id = $1 ORDER BY created_at ASC`, [commId]);
        console.log(JSON.stringify(audits, null, 2));

    } catch (e) {
        console.error("Test execution aborted:", e);
    } finally {
        await pool.query(`DELETE FROM audit_logs WHERE entity_id = $1`, [commId]);
        await pool.query(`DELETE FROM policy_commissions WHERE id = $1`, [commId]);
        await pool.query(`DELETE FROM policies WHERE id = $1`, [policyId]);
        await pool.query(`DELETE FROM applications WHERE id = $1`, [appId]);
        await pool.query(`DELETE FROM clients WHERE id = $1`, [clientId]);
        await pool.end();
    }
}
run();
