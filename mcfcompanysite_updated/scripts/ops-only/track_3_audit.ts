import { Pool } from 'pg';
import { adminUpdatePayoutStatus } from '../../lib/services/payout_control.service';
import { ApiErrorResponse } from '../../lib/validators/shared';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { rows: adminRows } = await pool.query(`SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1`);
    const { rows: agentRows } = await pool.query(`SELECT id, first_name FROM users WHERE role = 'AGENT' LIMIT 1`);
    const userAdmin = { ...adminRows[0], role: 'ADMIN' };
    const userAgent = { ...agentRows[0], role: 'AGENT' };

    console.log("=== FINAL AUDIT PROOF: PAID -> PENDING BLOCKED ===\n");

    // SETUP - SEED EXACTLY PAID ROW
    const { rows: newClient } = await pool.query(`INSERT INTO clients (first_name, last_name, phone, state, date_of_birth) VALUES ('Proof3', 'Blocked', '+15553334444', 'FL', '1985-01-01') RETURNING id`);
    const clientId = newClient[0].id;
    const { rows: newApp } = await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_type, submission_date, payment_timing, scheduled_draft_date, annual_premium, monthly_premium) VALUES ($1, $2, (SELECT id FROM carriers LIMIT 1), 'TERM', NOW(), 'POST_DATED', CURRENT_DATE + INTERVAL '5 days', 2400, 200) RETURNING id`, [clientId, userAgent.id]);
    const appId = newApp[0].id;
    const { rows: newPolicy } = await pool.query(`INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, status, effective_date, annual_premium, monthly_premium) VALUES ($1, $2, $3, (SELECT id FROM carriers LIMIT 1), 'PROOF-PAID', 'IN_FORCE', NOW(), 2400, 200) RETURNING id`, [appId, clientId, userAgent.id]);
    const policyId = newPolicy[0].id;
    
    // Create exactly in PAID state
    const { rows: newComm } = await pool.query(`
        INSERT INTO policy_commissions (policy_id, agent_id, commission_status, comp_status, estimated_annual_premium, agent_commission_amount, agency_gross_commission, agency_net_override_spread, agent_payout_class, agent_commission_percent, agent_advance_months, paid_commission, carrier_statement_date)
        VALUES ($1, $2, 'PAID', 'CALCULATED', 2400, 840, 1200, 360, 'STANDARD', 35, 9, 840, CURRENT_DATE) RETURNING id
    `, [policyId, userAgent.id]);
    const commId = newComm[0].id;

    try {
        console.log("1. INITIAL ROW STATE:");
        const { rows: pre } = await pool.query(`SELECT id as commission_id, commission_status, paid_commission FROM policy_commissions WHERE id = $1`, [commId]);
        console.log(JSON.stringify(pre[0], null, 2));

        console.log("\n2. ATTEMPTED MUTATION:");
        console.log("Requested status = PENDING");
        
        let apiError = null;
        try {
            await adminUpdatePayoutStatus(userAdmin, commId, { status: 'PENDING' });
            console.log("❌ FAILED: Mutation was allowed!");
        } catch (e) {
            apiError = e;
        }

        console.log("\n3. EXACT API RESPONSE:");
        if (apiError instanceof ApiErrorResponse) {
            console.log(`Status code: ${apiError.httpStatus}`);
            console.log(`Error message: ${apiError.message}`);
        } else {
            console.log(apiError);
        }

        console.log("\n4. EXACT DB ROW AFTER ATTEMPT:");
        const { rows: post } = await pool.query(`SELECT id as commission_id, commission_status, paid_commission FROM policy_commissions WHERE id = $1`, [commId]);
        console.log(JSON.stringify(post[0], null, 2));

        console.log("\n5. EXACT AUDIT PROOF:");
        const { rows: audits } = await pool.query(`SELECT created_at, action_type, old_values, new_values FROM audit_logs WHERE entity_id = $1 ORDER BY created_at ASC`, [commId]);
        if (audits.length === 0) {
            console.log("Proof verified: NO audit rows were written for the blocked attempt.");
        } else {
            console.log("❌ FAILED: Unexpected audit rows found!");
            console.log(JSON.stringify(audits, null, 2));
        }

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
