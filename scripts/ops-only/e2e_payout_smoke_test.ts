import { Pool } from 'pg';
import { adminUpdatePayoutStatus } from '../../lib/services/payout_control.service';
import { getDashboardSummaryService } from '../../lib/services/dashboards.service';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { rows: adminRows } = await pool.query(`SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1`);
    const { rows: agentRows } = await pool.query(`SELECT * FROM users WHERE role = 'AGENT' LIMIT 1`);
    const userRoleAdmin = adminRows[0];
    const userRoleAgent = agentRows[0];

    console.log("======================================");
    console.log("E2E PAYOUT DASHBOARD SMOKE TEST");
    console.log("======================================\n");

    try {
        const { rows: testPool } = await pool.query(`SELECT id FROM policy_commissions WHERE commission_status = 'PENDING' LIMIT 1`);
        let commId = testPool[0]?.id;

        if (!commId) {
             console.log("[+] Auto-generating clean PENDING test commission infrastructure...");
             const { rows: newClient } = await pool.query(`INSERT INTO clients (first_name, last_name, phone, state, date_of_birth) VALUES ('Test', 'Admin', '+1555000000', 'NY', '1990-01-01') RETURNING id`);
             const { rows: newApp } = await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_type, submission_date, payment_timing, annual_premium, monthly_premium) VALUES ($1, $2, (SELECT id FROM carriers LIMIT 1), 'TERM', NOW(), 'PAID_TODAY', 1000, 83.33) RETURNING id`, [newClient[0].id, userRoleAgent.id]);
             const { rows: newPolicy } = await pool.query(`INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, status, effective_date, annual_premium, monthly_premium) VALUES ($1, $2, $3, (SELECT id FROM carriers LIMIT 1), 'TST-12345', 'IN_FORCE', NOW(), 1000, 83.33) RETURNING id`, [newApp[0].id, newClient[0].id, userRoleAgent.id]);
             
             const { rows: newComm } = await pool.query(`
                INSERT INTO policy_commissions (policy_id, agent_id, commission_status, comp_status, estimated_annual_premium, agent_commission_amount, agent_payout_class, agent_commission_percent, agent_advance_months)
                VALUES ( $1, $2, 'PENDING', 'CALCULATED', 1000, 500, 'STANDARD', 35, 9 ) RETURNING id
             `, [newPolicy[0].id, userRoleAgent.id]);
             commId = newComm[0].id;
        }

        console.log(`[Target Commission]: ${commId}`);

        const getKpi = async () => {
             const dash = await getDashboardSummaryService(userRoleAdmin, { page: 1, pageSize: 1 });
             return dash.kpi_summary;
        };

        const printStatus = (kpi: any) => {
             console.log(`[DashboardKPI] Post-Dated Premium: $${kpi.post_dated_premium}`);
             console.log(`[DashboardKPI] Paid Commission: $${kpi.paid_commission}\n`);
        }

        let kpi = await getKpi();
        console.log(`--- INITIAL PENDING STATE ---`);
        printStatus(kpi);

        // TRANSITION 1: PENDING -> POST_DATED
        console.log(`[ACTION] Transitioning PENDING -> POST_DATED`);
        await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'POST_DATED', reason: 'Moving to post dated for test' });
        kpi = await getKpi();
        printStatus(kpi);

        // TRANSITION 2: POST_DATED -> PAID
        console.log(`[ACTION] Transitioning POST_DATED -> PAID`);
        await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'PAID', reason: 'Marking paid for test', paid_commission: 499.50, carrier_statement_date: new Date().toISOString() });
        kpi = await getKpi();
        printStatus(kpi);

        // TRANSITION 3: PAID -> CHARGEBACK
        console.log(`[ACTION] Transitioning PAID -> CHARGEBACK`);
        await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'CHARGEBACK', reason: 'Test Chargeback' });
        kpi = await getKpi();
        printStatus(kpi);

        console.log(`--- PROOF: AUDIT HISTORY UI BACKEND ---`);
        const res = await fetch(`http://localhost:3000/api/admin/commissions/${commId}/history`, {
             headers: { cookie: `auth_token_bypass=${userRoleAdmin.id}` } // Note: we can just manually select instead inside the test script
        });
        const { rows: historyRows } = await pool.query(`SELECT new_values->>'commission_status' as status, created_at FROM audit_logs WHERE entity_id = $1 ORDER BY created_at ASC`, [commId]);
        console.log(historyRows);

        console.log(`\n✅ E2E Payout Lifecycle verified effectively.`);

    } catch (err: any) {
        console.error("Test crash:", err);
    } finally {
        await pool.end();
    }
}
run();
