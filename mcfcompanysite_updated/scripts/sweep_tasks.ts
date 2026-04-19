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
    console.log("=== PHASE 5: Task Workflows ===");
    
    // Admin Auth
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    let adminId = adminIdOut.trim();
    if (!adminId) throw new Error("Need active ADMIN");
    const { stdout: svOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT session_version FROM users WHERE id='${adminId}'"`);
    const sessionPayload = { sub: adminId, role: 'ADMIN', session_version: parseInt(svOut.trim(), 10) || 1 };
    const cookieVal = await encrypt(sessionPayload);
    const headers = { 'Cookie': 'app_session=' + cookieVal, 'Content-Type': 'application/json' };

    console.log("\n1. Test: Create Task");
    let t1 = await fetch('http://localhost:3000/api/tasks', {
        method: 'POST', headers, body: JSON.stringify({
            task_type: 'MANUAL_FOLLOWUP',
            title: 'ZZ_BugSweep_Task_' + Math.random().toString(36).substring(7),
            description: 'Test sweep task workflow',
            priority: 'HIGH',
            assigned_to_user_id: adminId
        })
    });
    let t1Json = await t1.json();
    console.log("Task Create -> Status:", t1.status);
    console.log(t1Json);

    if (t1.status === 201) {
        let taskId = t1Json.data.id;

        console.log("\n2. Test: Reassign Task (Bulk Action)");
        let t2 = await fetch('http://localhost:3000/api/tasks/bulk', {
            method: 'POST', headers, body: JSON.stringify({
                action: 'ASSIGN',
                task_ids: [taskId],
                assigned_to_user_id: null // Unassign
            })
        });
        console.log("Task Reassign -> Status:", t2.status);
        console.log(await t2.json());

        console.log("\n3. Test: Complete Task");
        let t3 = await fetch(`http://localhost:3000/api/tasks/${taskId}/complete`, {
            method: 'POST', headers, body: JSON.stringify({
                resolution_notes: 'Completed by script sweep'
            })
        });
        let t3Json = await t3.json();
        console.log("Task Complete -> Status:", t3.status);
        console.log(t3Json);

        console.log("\n4. Test: Verify Task List");
        let t4 = await fetch(`http://localhost:3000/api/tasks?status=DONE`, {
            method: 'GET', headers
        });
        let t4Json = await t4.json();
        console.log("Task List Verification -> Status:", t4.status);
        console.log("Found completed tasks count:", t4Json.data?.length);
    }
}
runTest().catch(console.error);
