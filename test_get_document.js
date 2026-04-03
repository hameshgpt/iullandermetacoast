require('dotenv').config({ path: '.env.local' });
const { SignJWT } = require('jose');
const util = require('util');
const exec = util.promisify(require('child_process').exec);

async function encrypt(payload) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function run() {
    process.env.AWS_S3_BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME || 'test-bucket-for-proof';
    process.env.AWS_REGION = process.env.AWS_REGION || 'us-east-1';
    process.env.AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID || 'dummy';
    process.env.AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY || 'dummy';

    const rnd = Date.now().toString().slice(-6);

    // Get Admin and Agent
    const { stdout: adminDb } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const aParts = adminDb.trim().split('|');
    const adminToken = await encrypt({ sub: aParts[0], role: 'ADMIN', session_version: parseInt(aParts[1]||'1',10) });

    const { stdout: agentDb } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='AGENT' AND status='ACTIVE' LIMIT 1"`);
    const agParts = agentDb.trim().split('|');
    const agentToken = await encrypt({ sub: agParts[0], role: 'AGENT', session_version: parseInt(agParts[1]||'1',10) });

    // 1. Create a client assigned to Agent
    const { stdout: cDb } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO clients (first_name, last_name, email, phone, assigned_agent_id) VALUES ('AgentClient${rnd}', 'Test', 'agent.client.${rnd}@example.com', '555-0000', '${agParts[0]}') RETURNING id"`);
    const clientId = cDb.trim().split('\n')[0];

    // 2. Create document attached to the Client
    const { stdout: dDb } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO documents (entity_type, entity_id, storage_key, filename, mime_type, file_size_bytes, uploaded_by_user_id) VALUES ('CLIENT', '${clientId}', 'documents/CLIENT/123/uuid-test.pdf', 'test.pdf', 'application/pdf', 1024, '${agParts[0]}') RETURNING id"`);
    const docId = dDb.trim().split('\n')[0];

    console.log("=== PROOF: DOCUMENT RETRIEVAL FLOW ===");
    console.log(`Seeded target Document [${docId}] bound to Client [${clientId}] assigned to Agent [${agParts[0]}]`);
    
    // Agent attempts retrieval
    let res = await fetch(`http://localhost:3000/api/documents/${docId}/presign`, { headers: { 'Cookie': 'app_session=' + agentToken }});
    let agentRes = await res.json();
    console.log("\n[Test 1] Owning Agent requests GET URL (Allowed/Visible):");
    console.log(agentRes.ok ? `SUCCESS - Issued URL:\n${agentRes.data.presignedUrl}` : `FAIL - ${JSON.stringify(agentRes)}`);

    // Another Agent attempts retrieval? Admin is sufficient to test "different" constraints or unauthorized 
    // Wait, Admin inherently can't see it if we assume strict route logic blocks non-owners? Or Admin is global?
    // Let's create an "Attacker" Agent
    const { stdout: attackerDb } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO users (email, password_hash, first_name, last_name, role) VALUES ('attacker.${rnd}@example.com', 'pwd', 'Attacker', 'Agent', 'AGENT') RETURNING id"`);
    const attackerId = attackerDb.trim().split('\n')[0];
    const attackerToken = await encrypt({ sub: attackerId, role: 'AGENT', session_version: 1 });

    res = await fetch(`http://localhost:3000/api/documents/${docId}/presign`, { headers: { 'Cookie': 'app_session=' + attackerToken }});
    let attackerRes = await res.json();
    console.log("\n[Test 2] Unauthorized Agent requests GET URL (Denied/Hidden):");
    console.log(res.status === 403 ? "SUCCESS (Blocked)" : "FAIL - " + JSON.stringify(attackerRes));

}
run().catch(console.error);
