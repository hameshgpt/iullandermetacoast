import { SignJWT } from 'jose';
import util from 'util';

const exec = util.promisify(require('child_process').exec);

async function encrypt(payload: any) {
    const fallbackSecret = 'mcf-fallback-secure-secret-key-prod-0123';
    const secretKey = process.env.JWT_SECRET || fallbackSecret;
    const key = new TextEncoder().encode(secretKey);
    return await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1d')
      .sign(key);
}

async function runTest() {
    console.log("=== PHASE 2: Client Management ===");
    
    const { stdout: agentIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='AGENT' AND status='ACTIVE' LIMIT 1"`);
    let agentId = agentIdOut.trim();
    if (!agentId) {
        console.log("No agent found, creating one via db...");
        await exec(`psql "$DATABASE_URL" -c "INSERT INTO users (id, first_name, last_name, email, role, status) VALUES (gen_random_uuid(), 'Agent', 'Test', 'agent_sweep@test.com', 'AGENT', 'ACTIVE') RETURNING id;"`);
        const { stdout: aid } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE email='agent_sweep@test.com'"`);
        agentId = aid.trim();
    }
    console.log("[Info] Using Agent ID:", agentId);

    const { stdout: svOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT session_version FROM users WHERE id='${agentId}'"`);
    const sessionPayload = { sub: agentId, role: 'AGENT', session_version: parseInt(svOut.trim(), 10) || 1 };
    
    const cookieVal = await encrypt(sessionPayload);
    const headers = { 'Cookie': 'app_session=' + cookieVal, 'Content-Type': 'application/json' };

    console.log("\n1. Test: Create with full fields ('ZZ_BugSweep_Client_2026_04_01')");
    let c1 = await fetch('http://localhost:3000/api/clients', {
        method: 'POST', headers, body: JSON.stringify({
            first_name: 'ZZ_BugSweep', last_name: 'Client_Full',
            email: 'zz_client_full@test.com', phone: '555-0101', state: 'NY', date_of_birth: '1980-01-01'
        })
    });
    console.log("Full -> Status:", c1.status);
    console.log(await c1.json());

    console.log("\n2. Test: Create with optional blanks");
    // "Create with optional blanks" -> this often causes issues if empty string or weird data is sent. Let's send exactly what the form would send if empty.
    let c2 = await fetch('http://localhost:3000/api/clients', {
        method: 'POST', headers, body: JSON.stringify({
            first_name: 'ZZ_BugSweep', last_name: 'Client_Empty',
            email: '', phone: '', state: '', date_of_birth: ''
        })
    });
    console.log("Empty Strings -> Status:", c2.status);
    let c2Json = await c2.json();
    console.log(c2Json);

    // Let's also do exactly what the Form's `|| undefined` logic creates:
    console.log("\n3. Test: Create with undefined fields (form logic)");
    let c3 = await fetch('http://localhost:3000/api/clients', {
        method: 'POST', headers, body: JSON.stringify({
            first_name: 'ZZ_BugSweep', last_name: 'Client_Undef'
            // Omitted since undefined isn't serialized by JSON stringify
        })
    });
    console.log("Undef -> Status:", c3.status);
    let c3Json = await c3.json();
    console.log(c3Json);

    if (c3.status === 201) {
        const cid = c3Json.data.id;
        console.log("\n4. Test: Edit client (add optional data later)");
        let e1 = await fetch(`http://localhost:3000/api/clients/${cid}`, {
            method: 'PATCH', headers, body: JSON.stringify({
                phone: '555-1234', state: 'CA'
            })
        });
        console.log("Edit Add -> Status:", e1.status);
        console.log(await e1.json());

        console.log("\n5. Test: Clear optional fields");
        let e2 = await fetch(`http://localhost:3000/api/clients/${cid}`, {
            method: 'PATCH', headers, body: JSON.stringify({
                phone: '', email: '' // sending empty strings to clear!
            })
        });
        console.log("Edit Clear -> Status:", e2.status);
        console.log(await e2.json());
    }
}
runTest().catch(console.error);
