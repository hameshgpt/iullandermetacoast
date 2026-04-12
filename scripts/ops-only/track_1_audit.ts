import { Pool } from 'pg';
import { adminUpdatePayoutStatus } from '../../lib/services/payout_control.service';
import { getDashboardSummaryService } from '../../lib/services/dashboards.service';
import { fetchAgentPerformanceMetrics } from '../../lib/repositories/performance.repo';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { rows: adminRows } = await pool.query(`SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1`);
    const { rows: agentRows } = await pool.query(`SELECT id, first_name FROM users WHERE role = 'AGENT' LIMIT 1`);
    const userRoleAdmin = adminRows[0];
    const userRoleAgent = agentRows[0];

    const agentId = userRoleAgent.id;

    console.log("=== TRACK 1 ISOLATED PAYOUT AUDIT ===");

    try {
        // 1. ISOLATED SETUP
        const { rows: newClient } = await pool.query(`INSERT INTO clients (first_name, last_name, phone, state, date_of_birth) VALUES ('Track1', 'Test', '+1555000000', 'NY', '1990-01-01') RETURNING id`);
        const clientId = newClient[0].id;
        
        const { rows: newApp } = await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_type, submission_date, payment_timing, scheduled_draft_date, annual_premium, monthly_premium) VALUES ($1, $2, (SELECT id FROM carriers LIMIT 1), 'TERM', NOW(), 'POST_DATED', CURRENT_DATE + INTERVAL '5 days', 2400, 200) RETURNING id`, [clientId, agentId]);
        const appId = newApp[0].id;
        
        const { rows: newPolicy } = await pool.query(`INSERT INTO policies (application_id, client_id, agent_id, carrier_id, policy_number, status, effective_date, annual_premium, monthly_premium) VALUES ($1, $2, $3, (SELECT id FROM carriers LIMIT 1), 'AUDIT-12345', 'IN_FORCE', NOW(), 2400, 200) RETURNING id`, [appId, clientId, agentId]);
        const policyId = newPolicy[0].id;

        const { rows: newComm } = await pool.query(`
            INSERT INTO policy_commissions (policy_id, agent_id, commission_status, comp_status, estimated_annual_premium, agent_commission_amount, agency_gross_commission, agency_net_override_spread, agent_payout_class, agent_commission_percent, agent_advance_months)
            VALUES ($1, $2, 'PENDING', 'CALCULATED', 2400, 840, 1200, 360, 'STANDARD', 35, 9) RETURNING id
        `, [policyId, agentId]);
        const commId = newComm[0].id;

        const snapRow = async (label) => {
            const {rows: c} = await pool.query(`SELECT id, policy_id, commission_status, comp_status, paid_commission, agent_commission_amount, agency_gross_commission, agency_net_override_spread, carrier_statement_date, agent_payout_class, updated_at FROM policy_commissions WHERE id = $1`, [commId]);
            const {rows: p} = await pool.query(`SELECT id, application_id, status as policy_status, effective_date, updated_at FROM policies WHERE id = $1`, [policyId]);
            const {rows: a} = await pool.query(`SELECT id, payment_timing, status as app_status FROM applications WHERE id = $1`, [appId]);
            
            console.log(`\n--- DB SNAPSHOT: ${label} ---`);
            console.log("COMMISSION_ROW:", JSON.stringify(c[0]));
            console.log("POLICY_ROW:", JSON.stringify(p[0]));
            console.log("APPLICATION_ROW:", JSON.stringify(a[0]));
        }

        const metricsSnap = async (label) => {
            const perf = await fetchAgentPerformanceMetrics(pool, { period: 'all_time' });
            const agentPerf = perf.find(p => p.agent_id === agentId) || { written_deals: 0, placed_deals: 0, total_policies: 0, placement_rate: 0, persistency_rate: 0 };
            
            const dash = await getDashboardSummaryService(userRoleAdmin, { dateFrom: undefined, dateTo: undefined, targetUserId: agentId });
            
            console.log(`\n--- METRICS: ${label} ---`);
            console.log(`Dashboard Paid: $${dash.kpi_summary.paid_commission}`);
            console.log(`Dashboard Total Comm: $${dash.kpi_summary.total_agent_commission}`);
            console.log(`Earned Gross: $${dash.kpi_summary.total_agency_gross_commission}`);
            console.log(`Performance Persistency Rate: ${agentPerf.persistency_rate}% (Placed: ${agentPerf.placed_deals}, Total: ${agentPerf.total_policies})`);
        }

        // STEP 1: PENDING
        await snapRow('PENDING');
        await metricsSnap('PENDING');

        // STEP 2: POST_DATED
        await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'POST_DATED' });
        await snapRow('POST_DATED');
        await metricsSnap('POST_DATED');

        // STEP 3: PAID
        const pdX = 840;
        await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'PAID', paid_commission: pdX, carrier_statement_date: new Date().toISOString() });
        await snapRow('PAID');
        await metricsSnap('PAID');

        // STEP 4: CHARGEBACK
        await adminUpdatePayoutStatus(userRoleAdmin, commId, { status: 'CHARGEBACK', reason: 'Audit cancellation rule' });
        await snapRow('CHARGEBACK');
        await metricsSnap('CHARGEBACK');

        // AUDIT SNAP
        const { rows: audits } = await pool.query(`SELECT created_at, old_values, new_values FROM audit_logs WHERE entity_id = $1 ORDER BY created_at ASC`, [commId]);
        console.log(`\n--- AUDIT LOGS ---`);
        console.log(JSON.stringify(audits, null, 2));

        // CLEANUP
        await pool.query(`DELETE FROM audit_logs WHERE entity_id = $1`, [commId]);
        await pool.query(`DELETE FROM policy_commissions WHERE id = $1`, [commId]);
        await pool.query(`DELETE FROM policies WHERE id = $1`, [policyId]);
        await pool.query(`DELETE FROM applications WHERE id = $1`, [appId]);
        await pool.query(`DELETE FROM clients WHERE id = $1`, [clientId]);
        console.log("\nCleanup complete.");

    } catch (err) {
        await pool.query(`ROLLBACK`);
        console.error("Test crash:", err);
    } finally {
        await pool.end();
    }
}
run();
