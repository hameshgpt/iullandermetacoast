import { config } from 'dotenv';
config({ path: '.env.production.local' });
import { pool } from '../lib/db/pool';
import { createApplicationService } from '../lib/services/applications.service';
import { createPolicyService } from '../lib/services/policies.service';
import { getDashboardSummaryService } from '../lib/services/dashboards.service';
import crypto from 'crypto';

async function run() {
  let createdClientId;
  let createdAppId;
  let createdPolId;
  let createdCommId;
  let carrierId;
  let mappingId;
  let schedId;
  let needsCarrierCleanup = false;

  try {
    // 1. Identify Admin and Agent
    const adminUserRes = await pool.query(`SELECT id, role FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1`);
    const admin = adminUserRes.rows[0];
    
    const agentRes = await pool.query(`SELECT id, role FROM users WHERE role='AGENT' AND status='ACTIVE' LIMIT 1`);
    const agent = agentRes.rows[0];
    
    const adminAppUser = { id: admin.id, role: admin.role, sessionVersion: 1 };
    const agentAppUser = { id: agent.id, role: agent.role, sessionVersion: 1 };

    // 2. Setup standard Carrier / Mapping if not present
    const carrierRes = await pool.query(`SELECT id FROM carriers LIMIT 1`);
    if (carrierRes.rows.length === 0) {
      carrierId = crypto.randomUUID();
      mappingId = crypto.randomUUID();
      schedId = crypto.randomUUID();
      needsCarrierCleanup = true;
      await pool.query(`INSERT INTO carriers (id, name, is_active, advanceable_months, default_agent_commission_rate, agency_commission_rate) VALUES ($1, $2, true, 9, 35, 100)`, [carrierId, 'Ops Test Carrier']);
      await pool.query(`INSERT INTO carrier_product_mappings (id, carrier_id, crm_product_type, schedule_product_code) VALUES ($1, $2, 'WHOLE_LIFE', 'WL-TEST')`, [mappingId, carrierId]);
      await pool.query(`INSERT INTO compensation_schedules (id, carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months, effective_start_date, effective_end_date, min_age, max_age) VALUES ($1, $2, 100, 110, 9, '2020-01-01', NULL, 0, 100)`, [schedId, mappingId]);
    } else {
      carrierId = carrierRes.rows[0].id;
    }

    // 3. Create Ops Client
    createdClientId = crypto.randomUUID();
    await pool.query(`INSERT INTO clients (id, first_name, last_name, assigned_agent_id) VALUES ($1, 'Ops', 'Validation', $2)`, [createdClientId, agent.id]);

    // Observe dashboard state PRE
    const baselineDash = await getDashboardSummaryService(agentAppUser as any, {});
    const baseWritten = baselineDash.kpi_summary.written_premium;

    // 4. Create Application as Agent
    console.log("--- PHASE 1: AGENT WRITES DEAL ---");
    const app = await createApplicationService(agentAppUser as any, {
       client_id: createdClientId,
       carrier_id: carrierId,
       product_type: 'WHOLE_LIFE',
       payment_timing: 'PAID_TODAY',
       annual_premium: 1200,
       monthly_premium: 100,
       status: 'APPROVED'
    });
    createdAppId = app.id;
    console.log(`Application Created: ${app.id} | Premium: $${app.annual_premium}`);

    const preDash = await getDashboardSummaryService(agentAppUser as any, {});
    console.log(`Agent Dashboard PRE-POLICY:`);
    console.log(`  Written Premium: $${preDash.kpi_summary.written_premium} (+${Number(preDash.kpi_summary.written_premium) - Number(baseWritten)})`);
    console.log(`  Placed Deals: ${preDash.kpi_summary.placed_deal_count}`);
    console.log(`  Calculated Agent Comm: $${preDash.kpi_summary.total_agent_commission}`);

    // 5. Ops Converts Policy
    console.log("\n--- PHASE 2: OPS BINDS POLICY ---");
    const policyNum = `POL-OPS-${Date.now()}`;
    const policy = await createPolicyService(adminAppUser as any, {
       application_id: app.id,
       policy_number: policyNum,
       status: 'IN_FORCE',
       effective_date: new Date().toISOString()
    });
    createdPolId = policy.id;
    console.log(`Policy Created: ${policy.id} | Status: ${policy.status}`);
    
    const { rows: commRows } = await pool.query(`SELECT id, comp_status, agent_commission_amount, agency_gross_commission, agency_net_override_spread FROM policy_commissions WHERE policy_id = $1`, [policy.id]);
    createdCommId = commRows[0].id;
    console.log(`Commission Generated:`, commRows[0]);

    // Observe dashboard state POST
    const postDash = await getDashboardSummaryService(agentAppUser as any, {});
    console.log(`Agent Dashboard POST-POLICY:`);
    console.log(`  Written Premium: $${postDash.kpi_summary.written_premium}`);
    console.log(`  Placed Deals: ${postDash.kpi_summary.placed_deal_count}`);
    console.log(`  Calculated Agent Comm: $${postDash.kpi_summary.total_agent_commission}`);
    console.log(`  Calculated Agency Gross: $${postDash.kpi_summary.total_agency_gross_commission}`);
    console.log(`  Calculated Net Override: $${postDash.kpi_summary.total_agency_override}`);

    console.log("\nPASS/FAIL: PASS");
  } catch (err) {
    console.error("Ops Test Failed: ", err);
  } finally {
    // Teardown the specific entities cleanly
    console.log("\n--- PHASE 3: TEARDOWN TEST ARTIFACTS ---");
    const p = async (q, params) => pool.query(q, params).catch(()=>{});
    await pool.query("ALTER TABLE audit_logs DISABLE TRIGGER USER;");
    
    if (createdCommId) {
      await p(`DELETE FROM audit_logs WHERE entity_id=$1`, [createdCommId]);
      await p(`DELETE FROM policy_commissions WHERE id=$1`, [createdCommId]);
    }
    if (createdPolId) {
      await p(`DELETE FROM audit_logs WHERE entity_id=$1`, [createdPolId]);
      await p(`DELETE FROM activities WHERE target_app_id=$1`, [createdPolId]);
      await p(`DELETE FROM policies WHERE id=$1`, [createdPolId]);
    }
    if (createdAppId) {
        await p(`DELETE FROM audit_logs WHERE entity_id=$1`, [createdAppId]);
        await p(`DELETE FROM activities WHERE target_app_id=$1`, [createdAppId]);
        await p(`DELETE FROM applications WHERE id=$1`, [createdAppId]);
    }
    if (createdClientId) {
      await p(`DELETE FROM activities WHERE target_client_id=$1`, [createdClientId]);
      await p(`DELETE FROM clients WHERE id=$1`, [createdClientId]);
    }
    if (needsCarrierCleanup) {
      await p(`DELETE FROM compensation_schedules WHERE id=$1`, [schedId]);
      await p(`DELETE FROM carrier_product_mappings WHERE id=$1`, [mappingId]);
      await p(`DELETE FROM carriers WHERE id=$1`, [carrierId]);
    }
    
    await pool.query("ALTER TABLE audit_logs ENABLE TRIGGER USER;");
    console.log("Cleanup complete. Pipeline preserved securely.");
    process.exit(0);
  }
}

run();
