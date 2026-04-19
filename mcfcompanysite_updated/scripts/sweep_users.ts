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
    console.log("=== PHASE 1: User Management ===");
    
    // First, let's get any Admin user from DB directly to mock the session
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const adminId = adminIdOut.trim();
    if (!adminId) {
        throw new Error("No active ADMIN found in DB. Need PREREQ.");
    }
    console.log("[Info] Using Admin ID:", adminId);

    const sessionPayload = {
        sub: adminId, 
        role: 'ADMIN', 
        session_version: 1 // this might fail if DB has different version, let's query it
    };
    
    const { stdout: svOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT session_version FROM users WHERE id='${adminId}'"`);
    sessionPayload.session_version = parseInt(svOut.trim(), 10) || 1;

    const cookieVal = await encrypt(sessionPayload);
    const headers = {
        'Cookie': 'app_session=' + cookieVal,
        'Content-Type': 'application/json'
    };

    console.log("\n1. Test: Create User ('ZZ_BugSweep_Admin')");
    let createRes = await fetch('http://localhost:3000/api/admin/users', {
        method: 'POST',
        headers,
        body: JSON.stringify({
            first_name: 'ZZ_BugSweep',
            last_name: 'Admin',
            email: 'zz_bugsweep_admin@test.com',
            role: 'AGENT', // test role later
            password: 'Password123!'
        })
    });
    
    let createJson = await createRes.json();
    console.log("Status:", createRes.status);
    console.log("Response:", createJson);
    
    if (createRes.status !== 200) {
        console.log("CREATE FAILED. Aborting flow to fix.");
        return;
    }
    const newUserId = createJson.user.id;

    console.log("\n2. Test: Role Update");
    let roleRes = await fetch(`http://localhost:3000/api/admin/users/${newUserId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
            role: 'MANAGER'
        })
    });
    let roleJson = await roleRes.json();
    console.log("Status:", roleRes.status);
    console.log("Response:", roleJson);

    console.log("\n3. Test: Deactivate User");
    let deactRes = await fetch(`http://localhost:3000/api/admin/users/${newUserId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
            is_active: false,
            disabled_reason: 'Testing bug sweep'
        })
    });
    let deactJson = await deactRes.json();
    console.log("Status:", deactRes.status);
    console.log("Response:", deactJson);

    console.log("\n4. Test: Reactivate User");
    let reactRes = await fetch(`http://localhost:3000/api/admin/users/${newUserId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
            is_active: true
        })
    });
    let reactJson = await reactRes.json();
    console.log("Status:", reactRes.status);
    console.log("Response:", reactJson);

    console.log("\n5. Test: Reset Password");
    let resetRes = await fetch(`http://localhost:3000/api/admin/users/${newUserId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
            reset_password: 'NewStrongPassword123!'
        })
    });
    let resetJson = await resetRes.json();
    console.log("Status:", resetRes.status);
    console.log("Response:", resetJson);
}

runTest().catch(console.error);
