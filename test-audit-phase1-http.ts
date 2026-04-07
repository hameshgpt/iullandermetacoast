import { pool } from './lib/db/pool';
import { encrypt } from './lib/auth/session';
import crypto from 'crypto';

async function generateTestCookie(id: string, role: string, version: number) {
    const session = await encrypt({ sub: id, role, session_version: version });
    return `app_session=${session}`;
}

async function runTests() {
    console.log('--- PHASE 1 HTTP VERIFICATION ---');
    try {
        const passwordHash = 'dummy_hash';
        
        // Setup DB Mocks
        const managerId = crypto.randomUUID();
        const agentAId = crypto.randomUUID();
        const agentBId = crypto.randomUUID();
        
        await pool.query(
            `INSERT INTO users (id, first_name, last_name, email, role, status, password_hash, session_version) VALUES 
            ($1, 'Manager', 'A', $4, 'MANAGER', 'ACTIVE', $7, 1),
            ($2, 'Agent', 'A', $5, 'AGENT', 'ACTIVE', $7, 1),
            ($3, 'Agent', 'B', $6, 'AGENT', 'ACTIVE', $7, 1)`,
            [managerId, agentAId, agentBId, managerId+'@test.com', agentAId+'@test.com', agentBId+'@test.com', passwordHash]
        );
        await pool.query(`UPDATE users SET manager_id = $1 WHERE id = $2`, [managerId, agentAId]); // Agent A belongs to Manager A
        
        const clientAId = (await pool.query(`INSERT INTO clients (first_name, last_name, assigned_agent_id) VALUES ('Client', 'A', $1) RETURNING id`, [agentAId])).rows[0].id;
        const clientBId = (await pool.query(`INSERT INTO clients (first_name, last_name, assigned_agent_id) VALUES ('Client', 'B', $1) RETURNING id`, [agentBId])).rows[0].id;

        const docBId = (await pool.query(`INSERT INTO documents (entity_type, entity_id, storage_key, filename, mime_type, file_size_bytes) VALUES ('CLIENT', $1, 'dummy/key', 'doc.pdf', 'application/pdf', 100) RETURNING id`, [clientBId])).rows[0].id;
        
        // Wait for Next.js to be up
        console.log('[*] Ping Next.js server...');
        await new Promise(r => setTimeout(r, 1000));

        const base = 'http://localhost:3044';
        
        const managerCookie = await generateTestCookie(managerId, 'MANAGER', 1);
        const agentACookie = await generateTestCookie(agentAId, 'AGENT', 1);
        const agentBCookie = await generateTestCookie(agentBId, 'AGENT', 1);

        async function makeReq(name: string, pth: string, method: string, cookie: string, body?: any) {
            console.log(`\n=== ${name} ===`);
            console.log(`1. Route Tested: ${method} ${pth}`);
            const headers: any = { 'Cookie': cookie };
            if (body) headers['Content-Type'] = 'application/json';
            const reqShape = { method, headers: { Cookie: 'app_session=[SANITIZED_JWT]' }, body };
            console.log(`3. Request Shape: \n${JSON.stringify(reqShape, null, 2)}`);
            
            const res = await fetch(`${base}${pth}`, {
                method, headers, body: body ? JSON.stringify(body) : undefined
            });
            const text = await res.text();
            console.log(`4. HTTP Status Code: ${res.status}`);
            console.log(`5. Response Payload: \n${text}`);
        }

        console.log('\n--- NEGATIVE CONTROLS (DENIED ACCESS) ---');
        
        console.log(`\n2. Acting User: Agent A. Target Record: Client assigned to Agent B.`);
        await makeReq('Denied Cross-Agent Detail Access', `/api/clients/${clientBId}`, 'GET', agentACookie);
        console.log(`6. Enforcement File: lib/services/clients.service.ts -> enforceAgentOwnershipScope`);

        console.log(`\n2. Acting User: Manager A. Target Record: Document for Client assigned to Agent B.`);
        await makeReq('Denied Manager Cross-Team Document Access', `/api/documents/${docBId}/presign`, 'GET', managerCookie);
        console.log(`6. Enforcement File: app/api/documents/[id]/presign/route.ts -> enforceAgentOwnershipScope`);

        console.log(`\n2. Acting User: Agent A. Target Record: Client assigned to Agent B.`);
        await makeReq('Denied Unauthorized Mutation', `/api/clients/${clientBId}`, 'PATCH', agentACookie, { first_name: 'Hacked' });
        console.log(`6. Enforcement File: lib/services/clients.service.ts -> enforceAgentOwnershipScope`);

        console.log('\n--- POSITIVE CONTROLS (ALLOWED ACCESS) ---');

        const docAId = (await pool.query(`INSERT INTO documents (entity_type, entity_id, storage_key, filename, mime_type, file_size_bytes) VALUES ('CLIENT', $1, 'dummy/keyA', 'docA.pdf', 'application/pdf', 100) RETURNING id`, [clientAId])).rows[0].id;

        console.log(`\n2. Acting User: Manager A. Target Record: Document for Client A assigned to Agent A (who is under Manager A).`);
        await makeReq('Allowed In-Scope Document Access', `/api/documents/${docAId}/presign`, 'GET', managerCookie);
        console.log(`6. Enforcement File: app/api/documents/[id]/presign/route.ts -> enforceAgentOwnershipScope`);

        console.log(`\n2. Acting User: Agent B. Target Record: Detailed fetch for Client assigned to Agent B.`);
        await makeReq('Allowed Own-Record Detail Access', `/api/clients/${clientBId}`, 'GET', agentBCookie);

        console.log(`\n2. Acting User: Agent B. Target Record: Mutation on Client assigned to Agent B.`);
        await makeReq('Allowed Authorized Mutation', `/api/clients/${clientBId}`, 'PATCH', agentBCookie, { first_name: 'UpdatedB' });

        // CLEANUP
        await pool.query(`DELETE FROM documents WHERE id IN ($1, $2)`, [docBId, docAId]);
        await pool.query(`DELETE FROM clients WHERE id IN ($1, $2)`, [clientAId, clientBId]);
        await pool.query(`DELETE FROM users WHERE id IN ($1, $2, $3)`, [managerId, agentAId, agentBId]);

    } catch (e: any) {
        console.error({ message: e.message, code: e.code, name: e.name });
    } finally {
        pool.end();
        process.exit(0);
    }
}

runTests();
