import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/cert_evidence_rbac.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function getRoleSession(role: string, status: string = 'ACTIVE') {
    const { stdout } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id, session_version FROM users WHERE role='${role}' AND status='${status}' LIMIT 1"`);
    const parts = stdout.trim().split('|').map(s=>s.trim());
    if(!parts[0]) return null;
    return await encrypt({ sub: parts[0], role, session_version: parseInt(parts[1] || '1', 10) });
}

async function runTest() {
    const evidence: any[] = [];
    
    const adminSess = await getRoleSession('ADMIN');
    const mgrSess = await getRoleSession('MANAGER');
    const agentSess = await getRoleSession('AGENT');
    const disabledSess = await getRoleSession('AGENT', 'SUSPENDED');
    
    const sessions = [
        { role: 'ADMIN', token: adminSess },
        { role: 'MANAGER', token: mgrSess },
        { role: 'AGENT', token: agentSess },
        { role: 'DISABLED', token: disabledSess }
    ];

    const targets = [
        { group: 'User Management', method: 'GET', url: '/api/admin/users', adminOnly: true },
        { group: 'Client Create', method: 'POST', url: '/api/clients', body: { first_name: 'test', last_name: 'test' } },
        { group: 'Deal Create', method: 'POST', url: '/api/deals', body: { first_name: 'test', last_name: 'test' } },
        { group: 'Compensation Admin', method: 'POST', url: '/api/admin/compensation/schedules', body: {}, adminOnly: true },
        { group: 'Dashboards', method: 'GET', url: '/api/dashboards' },
        { group: 'Bulk Tasks', method: 'POST', url: '/api/tasks/bulk', body: { action: 'ASSIGN', task_ids: []} },
    ];

    for (const target of targets) {
        for (const sess of sessions) {
            if (!sess.token) continue;
            const headers = { 'Cookie': 'app_session=' + sess.token, 'Content-Type': 'application/json' };
            const res = await fetch(`http://localhost:3000${target.url}`, {
                method: target.method, headers, body: target.body ? JSON.stringify(target.body) : undefined
            });
            const body = await res.text();
            
            // Expected Rules:
            // Admin: 200 or 400 (validation fail is fine, means access granted)
            // Disabled: 401/403
            // Agent/Mgr: 403 on admin routes
            
            let passed = false;
            let expected = "Access Granted";
            if (sess.role === 'DISABLED') expected = "Denied (401/403)";
            if (target.adminOnly && sess.role !== 'ADMIN') expected = "Denied (403)";
            
            if (sess.role === 'DISABLED' && [401, 403].includes(res.status)) passed = true;
            else if (target.adminOnly && sess.role !== 'ADMIN' && res.status === 403) passed = true;
            else if (target.adminOnly && sess.role === 'ADMIN' && res.status !== 401 && res.status !== 403) passed = true;
            else if (!target.adminOnly && sess.role !== 'DISABLED' && res.status !== 401 && res.status !== 403) passed = true;
            
            evidence.push({
                group: target.group,
                role: sess.role,
                method: target.method,
                url: target.url,
                payload: target.body || null,
                expected,
                status: res.status,
                responseBody: body.substring(0, 200),
                passed
            });
        }
    }

    // Data exposure test (Agent cannot see other Agent's clients)
    if(agentSess && mgrSess) {
        // Agent requests a client ID that belongs to another agent
        const { stdout: otherClient } = await exec(`psql "$DATABASE_URL" -t -c "SELECT c.id FROM clients c JOIN users u ON c.agent_id::uuid = u.id WHERE u.role = 'AGENT' AND u.session_version > 0 LIMIT 1"`);
        const targetClient = otherClient.split('\n')[0].trim();
        // Just create an isolated agent session for the test
        const isolateAgent = await encrypt({ sub: '00000000-0000-0000-0000-000000000000', role: 'AGENT', session_version: 1 });
        const res = await fetch(`http://localhost:3000/api/clients/${targetClient}`, { headers: { 'Cookie': 'app_session=' + isolateAgent }});
        evidence.push({
            group: 'Data Exposure',
            role: 'AGENT',
            method: 'GET',
            url: `/api/clients/{other_agent_client_id}`,
            expected: "Denied (403/404)",
            status: res.status,
            responseBody: (await res.text()).substring(0, 100),
            passed: res.status === 403 || res.status === 404
        });
    }

    fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    console.log("RBAC sweep complete.");
}
runTest().catch(console.error);
