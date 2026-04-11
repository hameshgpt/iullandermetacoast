require('dotenv').config({ path: '.env.local' });
const { SignJWT } = require('jose');
const util = require('util');
const exec = util.promisify(require('child_process').exec);

async function encrypt(payload) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function run() {
    const rnd = Date.now().toString().slice(-6);

    // Get Admin and Agent
    const { stdout: adminDb } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const aParts = adminDb.trim().split('|');
    const adminToken = await encrypt({ sub: aParts[0], role: 'ADMIN', session_version: parseInt(aParts[1]||'1',10) });

    const { stdout: agentDb } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='AGENT' AND status='ACTIVE' LIMIT 1"`);
    const agParts = agentDb.trim().split('|');
    const agentToken = await encrypt({ sub: agParts[0], role: 'AGENT', session_version: parseInt(agParts[1]||'1',10) });

    // 1. Create a client assigned to Admin
    const clientName = `SecretClient${rnd}`;
    let res = await fetch('http://localhost:3000/api/clients', { 
        method: 'POST', 
        headers: { 'Cookie': 'app_session=' + adminToken, 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ first_name: clientName, last_name: 'Test', phone: '222-222-2222', state: 'CA', assigned_agent_id: aParts[0] }) 
    });
    const clientRes = await res.json();
    const targetClientId = clientRes.data?.id;

    console.log("=== PROOF 1: GLOBAL SEARCH ENFORCEMENT ===");
    console.log("Created target Client bound to ADMIN:", targetClientId);
    
    // Agent searches for it
    res = await fetch(`http://localhost:3000/api/search?q=${clientName}`, { headers: { 'Cookie': 'app_session=' + agentToken }});
    let agentSearch = await res.json();
    console.log("Agent Search Results (Denied/Hidden):", agentSearch.data.length === 0 ? "SUCCESS (0 hidden)" : "FAIL");

    // Admin searches for it
    res = await fetch(`http://localhost:3000/api/search?q=${clientName}`, { headers: { 'Cookie': 'app_session=' + adminToken }});
    let adminSearch = await res.json();
    console.log("Admin Search Results (Allowed/Visible):", adminSearch.data.length > 0 ? "SUCCESS (Visible)" : "FAIL");

    console.log("\n=== PROOF 2: BULK TASK SCOPE COMPLIANCE ===");
    // Create a task owned by Admin
    // For bulk, let's just attempt to UPDATE a task created by admin as the agent.
    const { stdout: taskDb } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO tasks (assigned_to_user_id, status, priority, description, due_date, related_entity_type, related_entity_id) VALUES ('${aParts[0]}', 'OPEN', 'HIGH', 'Test Bulk', NOW(), 'CLIENT', '${targetClientId}') RETURNING id"`);
    const taskId = taskDb.trim().split('\n')[0];
    console.log("Admin generated Task:", taskId);
    
    // Agent bulk updates it
    res = await fetch(`http://localhost:3000/api/tasks/bulk`, { 
        method: 'POST', 
        headers: { 'Cookie': 'app_session=' + agentToken, 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ action: 'UPDATE_STATUS', task_ids: [taskId], status: 'DONE' })
    });
    let bulkAgentUpdate = await res.json();
    console.log("Agent Bulk Update (Denied):", res.status, bulkAgentUpdate?.error?.message);

    // Admin bulk updates it
    res = await fetch(`http://localhost:3000/api/tasks/bulk`, { 
        method: 'POST', 
        headers: { 'Cookie': 'app_session=' + adminToken, 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ action: 'UPDATE_STATUS', task_ids: [taskId], status: 'DONE' })
    });
    let bulkAdminUpdate = await res.json();
    console.log("Admin Bulk Update (Allowed):", bulkAdminUpdate.ok ? "SUCCESS" : "FAIL");

    console.log("\n=== PROOF 3: CROSS-RECORD DOCUMENT UPLOADS ===");
    // Agent attempts to upload document to Admin's Client
    res = await fetch(`http://localhost:3000/api/documents/presign-upload`, { 
        method: 'POST', 
        headers: { 'Cookie': 'app_session=' + agentToken, 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ filename: 'test.pdf', mime_type: 'application/pdf', byte_size: 1000, entity_type: 'CLIENT', entity_id: targetClientId })
    });
    let agentDoc = await res.json();
    console.log("Agent Presign on Admin's Client (Denied):", res.status, agentDoc?.error?.message);

    // Admin attempts to upload
    res = await fetch(`http://localhost:3000/api/documents`, { 
        method: 'POST', 
        headers: { 'Cookie': 'app_session=' + adminToken, 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ filename: 'test.pdf', mime_type: 'application/pdf', byte_size: 1000, entity_type: 'CLIENT', entity_id: targetClientId, s3_key: 'test/key' })
    });
    let adminDoc = await res.json();
    console.log("Admin Document Finalize (Allowed):", adminDoc.ok ? "SUCCESS" : "FAIL - " + JSON.stringify(adminDoc));

}
run().catch(console.error);
