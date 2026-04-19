import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/cert_evidence_bugs.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function runTest() {
    const evidence: any[] = [];
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const adminId = adminIdOut.trim();
    const token = await encrypt({ sub: adminId, role: 'ADMIN', session_version: 1 });
    const headers = { 'Cookie': 'app_session=' + token, 'Content-Type': 'application/json' };

    // --- A. Deal Creation Optional Blanks ---
    // React UI natively stringifies undefined or blank forms to "" if controlled.
    const dealPayload = {
        first_name: "ZZ_Deal", last_name: "Tester", date_of_birth: "", phone: "", email: "", state: "CA",
        carrier_id: null, product_type: "TERM", annual_premium: null, face_amount: null, state_written: "", signature_date: "",
        agent_id: adminId
    };

    let dealDbResult: any = null;
    let dealId = null;
    const dealRes = await fetch('http://localhost:3000/api/deals', { method: 'POST', headers, body: JSON.stringify(dealPayload) });
    const dealStatus = dealRes.status;
    const dealBody = await dealRes.json();
    if(dealRes.ok) {
        dealId = dealBody.data?.id;
        const { stdout: clientRow } = await exec(`psql "$DATABASE_URL" -t -c "SELECT first_name, date_of_birth, phone FROM clients WHERE id='${dealBody.data?.client?.id}'"`);
        const parts = clientRow.trim().split('|').map(s=>s.trim());
        dealDbResult = { first_name: parts[0], date_of_birth: parts[1], phone: parts[2] };
    }

    evidence.push({
        section: "A. Empty Optional Field Submission (Unified Deal)",
        payloadSent: dealPayload,
        responseStatus: dealStatus,
        responseBody: dealBody,
        persistedDbRow: dealDbResult,
        passFail: dealDbResult && dealDbResult.phone === '' ? "PASS" : "FAIL"
    });


    // --- B. Compensation Matrix Audit Log Enum Fix ---
    const { stdout: carOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM carriers LIMIT 1"`);
    const carrierId = carOut.trim();

    const mapPayload = { carrier_id: carrierId, crm_product_type: 'TERM', schedule_product_code: 'Z-BUG-MAP-' + Date.now() };
    const mapRes = await fetch('http://localhost:3000/api/admin/compensation/mappings', { method: 'POST', headers, body: JSON.stringify(mapPayload) });
    const mapJson = await mapRes.json();
    
    // Check DB rows & audit logs directly
    let mapAuditRow = null;
    if (mapJson?.data?.id) {
         const { stdout: aRow } = await exec(`psql "$DATABASE_URL" -t -c "SELECT entity_type, action FROM audit_logs WHERE entity_id='${mapJson.data.id}' ORDER BY created_at DESC LIMIT 1"`);
         const ap = aRow.trim().split('|').map(x=>x.trim());
         mapAuditRow = { entity_type: ap[0], action: ap[1] };
    }

    evidence.push({
        section: "B. Matrix Audit Log ENUM 'COMMISSION' fix",
        payloadSent: mapPayload,
        responseStatus: mapRes.status,
        auditLogMatch: mapAuditRow,
        passFail: mapAuditRow && mapAuditRow.entity_type === 'COMMISSION' ? "PASS" : "FAIL"
    });


    fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    console.log("Bug fixes sweep complete.");
}
runTest().catch(console.error);
