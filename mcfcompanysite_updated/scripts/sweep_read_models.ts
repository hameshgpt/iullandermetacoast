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
    console.log("=== PHASE 6: Read-Model Reconciliation ===");
    
    // Admin Auth
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    let adminId = adminIdOut.trim();
    if (!adminId) throw new Error("Need active ADMIN");
    const { stdout: svOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT session_version FROM users WHERE id='${adminId}'"`);
    const sessionPayload = { sub: adminId, role: 'ADMIN', session_version: parseInt(svOut.trim(), 10) || 1 };
    const cookieVal = await encrypt(sessionPayload);
    const headers = { 'Cookie': 'app_session=' + cookieVal, 'Content-Type': 'application/json' };

    const tests = [
        { name: "Book of Business", url: "/api/policies" },
        { name: "Earnings", url: "/api/commissions" },
        { name: "Dashboard KPIs", url: "/api/dashboards" },
        { name: "Manager Workload", url: "/api/admin/workload" },
        { name: "System Health", url: "/api/admin/health" },
    ];

    for (const test of tests) {
        console.log(`\nTesting: ${test.name}`);
        const res = await fetch(`http://localhost:3000${test.url}`, { headers });
        console.log(`Status: ${res.status}`);
        if(res.status !== 200) {
            console.error(await res.text());
        } else {
            console.log("Success");
            let json = await res.json();
            // Optional: log summary of structure
            if (test.name === 'Book of Business') {
                console.log(json.data?.length, "deals found");
            } else if (test.name === 'Earnings') {
                 console.log(json.data?.length, "commissions found");
            } else if (test.name === 'Dashboard KPIs') {
                console.log("Groups:", Object.keys(json));
            } else if (test.name === 'System Health') {
                console.log("Status:", json.status);
            }
        }
    }
}

runTest().catch(console.error);
