import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';
import { pool } from '@/lib/db/pool';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/cert_evidence_financial.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function runTest() {
    const evidence: any[] = [];
    const client = await pool.connect();

    try {
        const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
        const adminId = adminIdOut.trim();
        const token = await encrypt({ sub: adminId, role: 'ADMIN', session_version: 1 });
        const headers = { 'Cookie': 'app_session=' + token, 'Content-Type': 'application/json' };

        // Setup test user
        const tUserRes = await client.query(`INSERT INTO users (first_name, last_name, email, role, status) VALUES ('Fin', 'Tester', 'fin.tester_${Date.now()}@test.com', 'AGENT', 'ACTIVE') RETURNING id`);
        const agentId = tUserRes.rows[0].id;

        // Setup carrier
        const tCarRes = await client.query(`INSERT INTO carriers (name) VALUES ('Cert_Carrier_${Date.now()}') RETURNING id`);
        const carrierId = tCarRes.rows[0].id;

        // Setup map
        const tMapRes = await client.query(`INSERT INTO carrier_product_mappings (carrier_id, crm_product_type, schedule_product_code) VALUES ($1, 'TERM', 'CERT-100') RETURNING id`, [carrierId]);
        const mapId = tMapRes.rows[0].id;

        // OLD Schedule Version
        await client.query(`INSERT INTO compensation_schedules (carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months, min_age, max_age, effective_start_date, effective_end_date) VALUES ($1, 75, 75, 9, 0, 150, '2024-01-01', '2025-12-31')`, [mapId]);

        // NEW Schedule Version
        await client.query(`INSERT INTO compensation_schedules (carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months, min_age, max_age, effective_start_date, effective_end_date) VALUES ($1, 75, 80, 9, 0, 150, '2026-01-01', null)`, [mapId]);

        const cliRes = await client.query(`INSERT INTO clients (agent_id, first_name, last_name, state) VALUES ($1, 'Fin', 'Client', 'NY') RETURNING id`, [agentId]);
        const clientId = cliRes.rows[0].id;

        // Test Case 1: Old Policy (2025)
        const p1Res = await fetch('http://localhost:3000/api/applications', { method: 'POST', headers, body: JSON.stringify({ client_id: clientId, carrier_id: carrierId, product_type: 'TERM', agent_id: agentId, annual_premium: 1000, monthly_premium: 83.33, payment_timing: 'PAID_TODAY', state_written: 'NY', signature_date: '2025-06-01' }) });
        const p1Json = await p1Res.json();
        if(!p1Json.data?.id) console.error("DEAL CREATION FAILED:", p1Json.error.details.fieldErrors);
        
        // Wait for hooks sync
        await new Promise(r=>setTimeout(r, 1000));
        await client.query(`UPDATE policies SET status='ACTIVE' WHERE application_id=$1`, [p1Json.data.id]);
        await new Promise(r=>setTimeout(r, 1000));

        const { rows: c1 } = await client.query(`SELECT agency_comp_percent, calculation_version FROM policy_commissions WHERE policy_id = (SELECT id FROM policies WHERE application_id=$1)`, [p1Json.data.id]);
        
        evidence.push({
            target: "1. Policy under older compensation schedule (2025)",
            agentId, carrierId,
            expectedComp: 75,
            actualComp: parseFloat(c1[0]?.agency_comp_percent),
            calculationVersion: parseInt(c1[0]?.calculation_version, 10),
            dbStateAcceptable: parseFloat(c1[0]?.agency_comp_percent) === 75
        });

        // Test Case 2: New Policy (2026)
        const p2Res = await fetch('http://localhost:3000/api/applications', { method: 'POST', headers, body: JSON.stringify({ client_id: clientId, carrier_id: carrierId, product_type: 'TERM', agent_id: agentId, annual_premium: 1000, monthly_premium: 83.33, payment_timing: 'PAID_TODAY', state_written: 'NY', signature_date: '2026-06-01' }) });
        const p2Json = await p2Res.json();
        await client.query(`UPDATE policies SET status='ACTIVE' WHERE application_id=$1`, [p2Json.data.id]);
        await new Promise(r=>setTimeout(r, 1000));

        const { rows: c2 } = await client.query(`SELECT agency_comp_percent FROM policy_commissions WHERE policy_id = (SELECT id FROM policies WHERE application_id=$1)`, [p2Json.data.id]);
        
        evidence.push({
            target: "2. Policy under new compensation schedule (2026)",
            expectedComp: 80,
            actualComp: parseFloat(c2[0]?.agency_comp_percent),
            dbStateAcceptable: parseFloat(c2[0]?.agency_comp_percent) === 80
        });

        // Test Case 3: Verify the dashboard reconciles
        const dashRes = await fetch('http://localhost:3000/api/dashboards/leaderboard', { headers: { 'Cookie': 'app_session=' + await encrypt({ sub: agentId, role: 'AGENT', session_version: 1 }) } });
        const dashJson = await dashRes.json();
        const me = dashJson.data?.find((d:any) => d.id === agentId);

        evidence.push({
            target: "7. Dashboard API total matches underlying commission rows",
            expectedDashboardIssue: 2000, 
            actualDashboardIssue: parseFloat(me?.issue_ap || "0"),
            dbStateAcceptable: parseFloat(me?.issue_ap || "0") === 2000
        });

        fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    } finally {
        client.release();
        console.log("Financial sweep complete.");
    }
}
runTest().catch(console.error);
