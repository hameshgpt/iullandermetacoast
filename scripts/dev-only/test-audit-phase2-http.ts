import { pool } from './lib/db/pool';
import { encrypt } from './lib/auth/session';
import crypto from 'crypto';

async function generateTestCookie(id: string, role: string, version: number) {
    const session = await encrypt({ sub: id, role, session_version: version });
    return `app_session=${session}`;
}

async function makeReq(label: string, path: string, method: string, cookie: string, body?: any) {
    const start = Date.now();
    const res = await fetch(`http://localhost:3044${path}`, {
        method,
        headers: { 'Cookie': cookie, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
    
    let data;
    const text = await res.text();
    try { data = JSON.parse(text); } catch { data = text; }
    
    console.log(`\n=== ${label} ===`);
    console.log(`1. Route Tested: ${method} ${path}`);
    console.log(`3. Request Shape: \n${JSON.stringify({ method, headers: { Cookie: 'app_session=[SANITIZED_JWT]' }, body }, null, 2)}`);
    console.log(`4. HTTP Status Code: ${res.status}`);
    console.log(`5. Response Payload: \n${JSON.stringify(data, null, 2)}`);
}

async function runTests() {
    try {
        console.log('--- PHASE 2 HTTP VERIFICATION ---');

        const agentId = crypto.randomUUID();
        const managerId = crypto.randomUUID();
        const adminId = crypto.randomUUID();

        await pool.query(`INSERT INTO users (id, email, first_name, last_name, role, password_hash, session_version) VALUES ($1, $2, 'Agent', 'A', 'AGENT', 'dummy', 1) ON CONFLICT DO NOTHING`, [agentId, agentId+'@test.com']);
        await pool.query(`INSERT INTO users (id, email, first_name, last_name, role, password_hash, session_version) VALUES ($1, $2, 'Manager', 'M', 'MANAGER', 'dummy', 1) ON CONFLICT DO NOTHING`, [managerId, managerId+'@test.com']);
        await pool.query(`INSERT INTO users (id, email, first_name, last_name, role, password_hash, session_version) VALUES ($1, $2, 'Admin', 'A', 'ADMIN', 'dummy', 1) ON CONFLICT DO NOTHING`, [adminId, adminId+'@test.com']);

        const agentCookie = await generateTestCookie(agentId, 'AGENT', 1);
        const managerCookie = await generateTestCookie(managerId, 'MANAGER', 1);
        const adminCookie = await generateTestCookie(adminId, 'ADMIN', 1);

        const clientId = (await pool.query(`INSERT INTO clients (first_name, last_name, assigned_agent_id) VALUES ('Client', 'Test', $1) RETURNING id`, [agentId])).rows[0].id;
        const carrierId = (await pool.query(`INSERT INTO carriers (name) VALUES ($1) RETURNING id`, ['Dummy Carrier ' + crypto.randomUUID()])).rows[0].id;
        const policyId = (await pool.query(`INSERT INTO policies (client_id, agent_id, status, carrier_id, policy_number, effective_date, annual_premium) VALUES ($1, $2, 'ACTIVE', $3, 'POL-123', '2026-01-01', 1000) RETURNING id`, [clientId, agentId, carrierId])).rows[0].id;

        const commissionId = (await pool.query(`INSERT INTO policy_commissions (policy_id, agent_id, estimated_annual_premium, commission_status, comp_status, agency_comp_percent, agency_gross_commission, agent_commission_percent, agent_commission_amount, agency_net_override_spread) VALUES ($1, $2, 1000, 'PENDING', 'CALCULATED', 100, 1000, 50, 500, 500) RETURNING id`, [policyId, agentId])).rows[0].id;

        const appId = (await pool.query(`INSERT INTO applications (client_id, agent_id, carrier_id, product_variant, product_type, user_id, expected_annual_premium, monthly_premium, annual_premium, payment_timing) VALUES ($1, $2, $3, 'STANDARD', 'TERM', $2, 1000, 100, 1200, 'PAID_TODAY') RETURNING id`, [clientId, agentId, carrierId])).rows[0].id;

        console.log(`\n--- TICKET 12: RESPONSE MINIMIZATION (APPLICATIONS) ---`);
        await makeReq('Minimized Own-Record Application Payload (Ticket 12)', `/api/applications/${appId}`, 'GET', agentCookie);

        console.log(`\n--- TICKET 14: FINANCIAL EXPOSURE AUDIT ---`);
        await makeReq('Denied Lower-Role Gross Economics Exposure (Ticket 14) - Agent Fetch', `/api/commissions?agentId=${agentId}`, 'GET', agentCookie);
        await makeReq('Allowed Higher-Role Gross Economics Exposure (Ticket 14) - Admin Fetch', `/api/commissions?agentId=${agentId}`, 'GET', adminCookie);

        console.log(`\n--- TICKET 15: EXPORT/REPORT SCOPING ---`);
        await makeReq('Export Row Scope Matches UI Scope (Ticket 15) - Manager Fetching Global List', `/api/applications`, 'GET', managerCookie);

        // CLEANUP
        await pool.query(`DELETE FROM applications WHERE id = $1`, [appId]);
        await pool.query(`DELETE FROM policy_commissions WHERE id = $1`, [commissionId]);
        await pool.query(`DELETE FROM policies WHERE id = $1`, [policyId]);
        await pool.query(`DELETE FROM clients WHERE id = $1`, [clientId]);
        await pool.query(`DELETE FROM users WHERE id IN ($1, $2, $3)`, [agentId, managerId, adminId]);
        await pool.query(`DELETE FROM carriers WHERE id = $1`, [carrierId]);

    } catch (err: any) {
        console.error({ message: err.message, code: err.code, name: err.name });
    } finally {
        pool.end();
        process.exit(0);
    }
}
runTests();
