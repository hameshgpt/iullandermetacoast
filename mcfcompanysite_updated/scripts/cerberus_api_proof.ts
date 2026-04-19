import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';
import { randomUUID } from 'crypto';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/proof_api.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function getRoleSession(role: string, status: string = 'ACTIVE') {
    const { stdout } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id, session_version FROM users WHERE role='${role}' AND status='${status}' LIMIT 1"`);
    const parts = stdout.trim().split('|').map((s: string) => s.trim());
    if(!parts[0]) return null;
    return await encrypt({ sub: parts[0], role, session_version: parseInt(parts[1] || '1', 10) });
}

async function runTest() {
    const evidence: any[] = [];
    const rnd = Date.now().toString().slice(-6);

    const adminTok = await getRoleSession('ADMIN');
    const mgrTok = await getRoleSession('MANAGER');
    const agtTok = await getRoleSession('AGENT');

    const { stdout: carrierOut } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO carriers (name) VALUES ('Cert_Valid_${rnd}') RETURNING id"`);
    let carrierId = carrierOut.trim().split('\n')[0].trim();

    // A. Unified Deal Runtime Proof
    const dealPayload = {
        client: { first_name: "CertA", last_name: "Unified", state: "CA", phone: "111-111-1111" },
        application: {
            carrier_id: carrierId,
            product_type: "TERM",
            term_years: 10,
            monthly_premium: 85.00,
            payment_timing: "PAID_TODAY"
        }
    };

    const adminHdrs = { 'Cookie': 'app_session=' + adminTok, 'Content-Type': 'application/json' };
    const dealRes = await fetch('http://localhost:3000/api/deals', { method: 'POST', headers: adminHdrs, body: JSON.stringify(dealPayload) });
    const dealJson = await dealRes.json();
    
    let a_clientRow = null, a_appRow = null, a_auditRow = null;
    if (dealJson.data?.client?.id && dealJson.data?.application?.id) {
         const { stdout: dbC } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id, first_name, state FROM clients WHERE id='${dealJson.data.client.id}'"`);
         a_clientRow = dbC.trim();
         const { stdout: dbA } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id, monthly_premium FROM policies WHERE id='${dealJson.data.application.id}'"`);
         a_appRow = dbA.trim();
         const { stdout: auA } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT action_type, entity_type FROM audit_logs WHERE entity_id='${dealJson.data.application.id}' LIMIT 1"`);
         a_auditRow = auA.trim();
    }

    evidence.push({
        section: "A. Unified Deal",
        route: "POST /api/deals",
        role: "ADMIN",
        payload: dealPayload,
        status: dealRes.status,
        response: dealJson,
        clientRow: a_clientRow,
        applicationRow: a_appRow,
        auditRow: a_auditRow,
        passFail: (dealRes.status === 201 && a_clientRow) ? "PASS" : "FAIL"
    });

    // B. Compensation Mapping Proof
    const mapPayload = { carrier_id: carrierId, crm_product_type: 'WHOLE_LIFE', schedule_product_code: 'CERT-MAP-' + rnd };
    const mapRes = await fetch('http://localhost:3000/api/admin/compensation/mappings', { method: 'POST', headers: adminHdrs, body: JSON.stringify(mapPayload) });
    const mapJson = await mapRes.json();

    let b_mapRow = null, b_auditRow = null;
    if (mapJson?.id) {
         const { stdout: mapC } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id, schedule_product_code FROM carrier_product_mappings WHERE id='${mapJson.id}'"`);
         b_mapRow = mapC.trim();
         const { stdout: mapAu } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT action_type, entity_type FROM audit_logs WHERE entity_id='${mapJson.id}' LIMIT 1"`);
         b_auditRow = mapAu.trim();
    }

    evidence.push({
        section: "B. Compensation Mapping",
        route: "POST /api/admin/compensation/mappings",
        role: "ADMIN",
        payload: mapPayload,
        status: mapRes.status,
        response: mapJson,
        mappingRow: b_mapRow,
        auditRow: b_auditRow,
        passFail: (mapRes.status === 200 && b_mapRow) ? "PASS" : "FAIL"
    });

    // C. Compensation Schedule Proof
    const schedPayload = {
        carrier_product_mapping_id: mapJson?.id || randomUUID(),
        contract_level: 90,
        agency_comp_percent: 110,
        advance_months: 9
    };
    const schedRes = await fetch('http://localhost:3000/api/admin/compensation/schedules', { method: 'POST', headers: adminHdrs, body: JSON.stringify(schedPayload) });
    const schedJson = await schedRes.json();

    let c_schedRow = null, c_auditRow = null;
    if (schedJson?.id) {
         const { stdout: schC } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id, contract_level FROM compensation_schedules WHERE id='${schedJson.id}'"`);
         c_schedRow = schC.trim();
         const { stdout: schAu } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT action_type, entity_type FROM audit_logs WHERE entity_id='${schedJson.id}' LIMIT 1"`);
         c_auditRow = schAu.trim();
    }

    evidence.push({
        section: "C. Compensation Schedule",
        route: "POST /api/admin/compensation/schedules",
        role: "ADMIN",
        payload: schedPayload,
        status: schedRes.status,
        response: schedJson,
        scheduleRow: c_schedRow,
        auditRow: c_auditRow,
        passFail: (schedRes.status === 200 && c_schedRow) ? "PASS" : "FAIL"
    });

    // D. RBAC Re-test Using VALID Payloads
    // We already tested ADMIN (it passes with 200/201). Now we test MANAGER & AGENT for the Admin lines.
    // For Deal Creation, all ACTIVE users should pass. For Compensation, non-admins should fail cleanly without 400 validation error!
    
    // Agent Deal Creation (Expect 201)
    const agentHdrs = { 'Cookie': 'app_session=' + agtTok, 'Content-Type': 'application/json' };
    const rbacDealPayload = {
        client: { first_name: "RbacAgt", last_name: "Test", state: "NV" },
        application: { carrier_id: carrierId, product_type: "TERM", monthly_premium: 10, payment_timing: "PAID_TODAY" }
    };
    const adRes = await fetch('http://localhost:3000/api/deals', { method: 'POST', headers: agentHdrs, body: JSON.stringify(rbacDealPayload) });
    evidence.push({
        section: "D. RBAC: Agent Deal Create", role: "AGENT", payload: rbacDealPayload,
        status: adRes.status, allowed: adRes.ok, passFail: adRes.status === 201 ? "PASS" : "FAIL", body: await adRes.text()
    });

    // Manager / Agent Compensation routes (Expect 403 Forbidden with VALID payloads)
    const rbacMapPayload = { carrier_id: carrierId, crm_product_type: 'IUL', schedule_product_code: 'AGENT-TEST' };
    
    const mgrHdrs = { 'Cookie': 'app_session=' + mgrTok, 'Content-Type': 'application/json' };
    const mmRes = await fetch('http://localhost:3000/api/admin/compensation/mappings', { method: 'POST', headers: mgrHdrs, body: JSON.stringify(rbacMapPayload) });
    evidence.push({
        section: "D. RBAC: Manager Mapping Create", role: "MANAGER", payload: rbacMapPayload,
        status: mmRes.status, allowed: mmRes.ok, passFail: mmRes.status === 403 ? "PASS" : "FAIL", body: await mmRes.text()
    });

    const amRes = await fetch('http://localhost:3000/api/admin/compensation/mappings', { method: 'POST', headers: agentHdrs, body: JSON.stringify(rbacMapPayload) });
    evidence.push({
        section: "D. RBAC: Agent Mapping Create", role: "AGENT", payload: rbacMapPayload,
        status: amRes.status, allowed: amRes.ok, passFail: amRes.status === 403 ? "PASS" : "FAIL", body: await amRes.text()
    });

    // Schedule create (using valid mapped id)
    const rbacSchedPayload = schedPayload; // Exactly identical valid payload just executed by Admin
    const msRes = await fetch('http://localhost:3000/api/admin/compensation/schedules', { method: 'POST', headers: mgrHdrs, body: JSON.stringify(rbacSchedPayload) });
    evidence.push({
        section: "D. RBAC: Manager Schedule Create", role: "MANAGER", payload: rbacSchedPayload,
        status: msRes.status, allowed: msRes.ok, passFail: msRes.status === 403 ? "PASS" : "FAIL", body: await msRes.text()
    });

    const asRes = await fetch('http://localhost:3000/api/admin/compensation/schedules', { method: 'POST', headers: agentHdrs, body: JSON.stringify(rbacSchedPayload) });
    evidence.push({
        section: "D. RBAC: Agent Schedule Create", role: "AGENT", payload: rbacSchedPayload,
        status: asRes.status, allowed: asRes.ok, passFail: asRes.status === 403 ? "PASS" : "FAIL", body: await asRes.text()
    });

    fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    console.log("API Proof Run Complete");
}
runTest().catch(console.error);
