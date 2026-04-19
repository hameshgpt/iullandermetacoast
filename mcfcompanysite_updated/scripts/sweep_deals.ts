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
    console.log("=== PHASE 3: Application / Deal Creation ===");
    
    // Auth
    const { stdout: agentIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='AGENT' AND status='ACTIVE' LIMIT 1"`);
    let agentId = agentIdOut.trim();
    if (!agentId) throw new Error("Need agent");
    const { stdout: svOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT session_version FROM users WHERE id='${agentId}'"`);
    const sessionPayload = { sub: agentId, role: 'AGENT', session_version: parseInt(svOut.trim(), 10) || 1 };
    const cookieVal = await encrypt(sessionPayload);
    const headers = { 'Cookie': 'app_session=' + cookieVal, 'Content-Type': 'application/json' };

    // Get a carrier ID
    const { stdout: carrierOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM carriers WHERE is_active=true LIMIT 1"`);
    const carrierId = carrierOut.trim() || await (async () => {
        await exec(`psql "$DATABASE_URL" -c "INSERT INTO carriers (id, name, is_active) VALUES (gen_random_uuid(), 'TestCarrier', true)"`);
        const { stdout: c2 } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM carriers LIMIT 1"`);
        return c2.trim();
    })();
    console.log("[Info] Using Carrier ID:", carrierId);

    console.log("\n1. Test: New client + new deal ('ZZ_BugSweep_Deal')");
    let d1 = await fetch('http://localhost:3000/api/deals', {
        method: 'POST', headers, body: JSON.stringify({
            client: {
                first_name: 'ZZ_BugSweep', last_name: 'NewClientDeal',
                email: 'zz_deal@test.com'
            },
            application: {
                carrier_id: carrierId,
                product_type: 'TERM',
                monthly_premium: 50.00,
                face_amount: 100000,
                payment_timing: 'PAID_TODAY',
                // Optional blanks explicitly tested here:
                scheduled_draft_date: '',
                state_written: '',
                existing_carrier_name: ''
            }
        })
    });
    console.log("Unified Deal -> Status:", d1.status);
    let d1Json = await d1.json();
    console.log(d1Json);

    // If unified deal works, the database should have created both of them.
    if(d1.status === 201) {
        let clientId = d1Json.data.client_id;
        
        console.log("\n2. Test: Existing client + new application");
        let d2 = await fetch('http://localhost:3000/api/applications', {
            method: 'POST', headers, body: JSON.stringify({
                client_id: clientId,
                carrier_id: carrierId,
                product_type: 'WHOLE_LIFE',
                monthly_premium: 15.50,
                payment_timing: 'POST_DATED',
                scheduled_draft_date: '2026-05-01'
            })
        });
        console.log("Existing Client App -> Status:", d2.status);
        console.log(await d2.json());
    }
}
runTest().catch(console.error);
