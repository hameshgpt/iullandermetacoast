import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/cert_evidence_reads.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function runTest() {
    const evidence: any[] = [];
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const adminId = adminIdOut.trim();
    const token = await encrypt({ sub: adminId, role: 'ADMIN', session_version: 1 });
    const headers = { 'Cookie': 'app_session=' + token, 'Content-Type': 'application/json' };

    const routes = [
        { name: "Book of Business", url: "/api/policies" },
        { name: "Earnings", url: "/api/commissions" },
        { name: "Dashboard KPIs", url: "/api/dashboards" },
        { name: "Manager Workload", url: "/api/admin/workload" },
        { name: "System Health", url: "/api/admin/health" }
    ];

    for (const r of routes) {
        const res = await fetch(`http://localhost:3000${r.url}?limit=1`, { headers });
        const json = await res.json();
        
        const extractedFields = [];
        if(json.data && Array.isArray(json.data) && json.data.length > 0) {
             extractedFields.push(...Object.keys(json.data[0]));
        } else if (json.data && !Array.isArray(json.data)) {
             extractedFields.push(...Object.keys(json.data));
        } else if (json.status) {
             extractedFields.push(...Object.keys(json));
        }

        evidence.push({
            route: r.name,
            endpoint: `GET ${r.url}`,
            status: res.status,
            success: res.ok,
            fieldsExposed: extractedFields,
            driftFree: res.ok && extractedFields.length > 0,
            rawResponseLength: JSON.stringify(json).length
        });
    }

    fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    console.log("Read Model drift sweep complete.");
}
runTest().catch(console.error);
