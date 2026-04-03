import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/cert_api_proof.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function getRoleSession(role: string, status: string = 'ACTIVE') {
    const { stdout } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='${role}' AND status='${status}' LIMIT 1"`);
    const parts = stdout.trim().split('|');
    if(!parts[0]) return null;
    return { token: await encrypt({ sub: parts[0], role, session_version: parseInt(parts[1] || '1', 10) }), id: parts[0] };
}

async function runApiSuite() {
    const evidence: any[] = [];
    const rnd = Date.now().toString().slice(-6);

    const admin = await getRoleSession('ADMIN');
    const agent = await getRoleSession('AGENT');

    const { stdout: carrierOut } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO carriers (name) VALUES ('API_Carrier_${rnd}') RETURNING id"`);
    let carrierId = carrierOut.trim().split('\n')[0].trim();
    
    const apiHdrs = { 'Cookie': 'app_session=' + admin.token, 'Content-Type': 'application/json' };
    
    // --- A. Canonical Unified Deal Runtime Create ---
    try {
        const payload = {
            client: { first_name: 'Api', last_name: 'Deal' + rnd, phone: '123-555-' + rnd.slice(-4), state: 'CA', date_of_birth: '1980-08-08' },
            application: { carrier_id: carrierId, product_type: 'TERM', monthly_premium: 55, payment_timing: 'PAID_TODAY' }
        };
        const req = await fetch('http://localhost:3000/api/deals', { method: 'POST', headers: apiHdrs, body: JSON.stringify(payload) });
        const resStats = req.status;
        const resBody = await req.json();

        // Safe parse
        const clientId = resBody?.data?.client?.id;
        const appId = resBody?.data?.application?.id;
        
        let auditRow = "N/A";
        if (appId) {
             const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${appId}' AND entity_type='APPLICATION' ORDER BY created_at DESC LIMIT 1"`);
             auditRow = audit.trim();
        }

        evidence.push({
            test: "API Canonical Unified Deal Create", payload, response: { status: resStats, body: resBody },
            db_row: `Client: ${clientId || 'null'} | App: ${appId || 'null'}`, audit_row: auditRow, passFail: appId ? "PASS" : "FAIL"
        });
    } catch(e: any) { evidence.push({ test: "API Canonical Unified Deal Create", error: e.message, passFail: "FAIL" }); }

    // --- B. Compensation Mapping Runtime Create ---
    let mapIdVal = null;
    let prodCodeVal = 'APIMAP' + rnd;
    try {
        const payload = { carrier_id: carrierId, crm_product_type: 'TERM', schedule_product_code: prodCodeVal };
        const req = await fetch('http://localhost:3000/api/admin/compensation/mappings', { method: 'POST', headers: apiHdrs, body: JSON.stringify(payload) });
        const resStats = req.status;
        const resBody = await req.json();

        mapIdVal = resBody?.id; // Note: mappings route returns the raw row as JSON, not encased in {data}
        let auditRow = "N/A";
        if (mapIdVal) {
             const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${mapIdVal}' AND entity_type='COMMISSION' ORDER BY created_at DESC LIMIT 1"`);
             auditRow = audit.trim();
        }

        evidence.push({
            test: "API Compensation Mapping Create", payload, response: { status: resStats, body: resBody },
            db_row: mapIdVal || 'null', audit_row: auditRow, passFail: mapIdVal ? "PASS" : "FAIL"
        });
    } catch(e: any) { evidence.push({ test: "API Compensation Mapping Create", error: e.message, passFail: "FAIL" }); }

    // --- C. Compensation Schedule Runtime Create ---
    try {
        const payload = { 
            carrier_product_mapping_id: mapIdVal, contract_level: 80, agency_comp_percent: 100, advance_months: 6,
            min_age: 0, max_age: 150, effective_start_date: new Date().toISOString().split('T')[0]
        };
        const req = await fetch('http://localhost:3000/api/admin/compensation/schedules', { method: 'POST', headers: apiHdrs, body: JSON.stringify(payload) });
        const resStats = req.status;
        const resBody = await req.json();

        const schedId = resBody?.id; // raw row JSON
        let auditRow = "N/A";
        if (schedId) {
             const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${schedId}' AND entity_type='COMMISSION' ORDER BY created_at DESC LIMIT 1"`);
             auditRow = audit.trim();
        }

        evidence.push({
            test: "API Compensation Schedule Create", payload, response: { status: resStats, body: resBody },
            db_row: schedId || 'null', audit_row: auditRow, passFail: schedId ? "PASS" : "FAIL"
        });
    } catch(e: any) { evidence.push({ test: "API Compensation Schedule Create", error: e.message, passFail: "FAIL" }); }

    // --- D. Duplicate-Submit Protection Test ---
    // EXPECTATION: The first request should succeed (201), the second should fail (409) due to pg_advisory_xact_lock locking against exact duplicate attributes within 1 min.
    const dupRef = "Dup" + rnd;
    const dupClient = { first_name: "ApiDup", last_name: dupRef, phone: "555-444-3333", state: "TX" };
    const dupDeal = { client: dupClient, application: { carrier_id: carrierId, product_type: "TERM", monthly_premium: 20, payment_timing: "PAID_TODAY" } };

    const [dRes1, dRes2] = await Promise.all([
        fetch('http://localhost:3000/api/deals', { method: 'POST', headers: apiHdrs, body: JSON.stringify(dupDeal) }),
        fetch('http://localhost:3000/api/deals', { method: 'POST', headers: apiHdrs, body: JSON.stringify(dupDeal) })
    ]);

    const status1 = dRes1.status; const status2 = dRes2.status;
    const { stdout: dbDup } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT count(*) FROM clients WHERE last_name='${dupRef}'"`);
    
    evidence.push({
        test: "API Duplicate-Submit Protection Test",
        expectation: "Contract guarantees idempotency constraints. Simultaneous submission of exact payload must record exactly 1 creation and 1 rejection (201, 409).",
        payload: dupDeal,
        response: `Req1: ${status1} - Req2: ${status2}`,
        db_row: `Matches created in DB: ${dbDup.trim()}`,
        audit_row: "N/A",
        passFail: ((status1 === 201 && status2 === 409) || (status1 === 409 && status2 === 201)) && dbDup.trim() === '1' ? "PASS" : "FAIL"
    });

    // --- E. Delegated Ownership Verification ---
    // EXPECTATION: Form submitted by an admin but assigned to an agent should bond BOTH client AND application to the target agent.
    const delDeal = {
        client: { first_name: "Delegated", last_name: "ApiOwner", phone: "888-777-6666", state: "FL", assigned_agent_id: agent.id },
        application: { carrier_id: carrierId, product_type: "TERM", monthly_premium: 100, payment_timing: "PAID_TODAY" }
    };
    
    const delRes = await fetch('http://localhost:3000/api/deals', { method: 'POST', headers: apiHdrs, body: JSON.stringify(delDeal) });
    const delJson = await delRes.json();

    let clientOwner = null, appOwner = null, delDb = null;
    if (delJson.data?.client?.id) {
         const { stdout: ownerCheck } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT c.assigned_agent_id, a.agent_id FROM clients c JOIN applications a ON a.client_id=c.id WHERE c.id='${delJson.data.client.id}'"`);
         delDb = ownerCheck.trim();
         const ids = delDb.split('|');
         clientOwner = ids[0]; appOwner = ids[1];
    }

    evidence.push({
        test: "API Delegated Ownership Verification",
        expectation: "Admin submitting with `assigned_agent_id` overrides default assignment to themselves, setting Target Agent correctly.",
        payload: delDeal,
        response: { status: delRes.status, body: delJson },
        db_row: `Client Agent ID: ${clientOwner} | App Agent ID: ${appOwner}`,
        audit_row: "N/A",
        passFail: (clientOwner === agent.id && appOwner === agent.id) ? "PASS" : "FAIL"
    });

    fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    console.log("API Runtime Certification Suite Complete");
}

runApiSuite().catch(console.error);
