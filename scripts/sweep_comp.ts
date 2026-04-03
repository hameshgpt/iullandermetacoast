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
    console.log("=== PHASE 4: Compensation / Carrier Mutations ===");
    
    // Admin Auth
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    let adminId = adminIdOut.trim();
    if (!adminId) throw new Error("Need active ADMIN");
    const { stdout: svOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT session_version FROM users WHERE id='${adminId}'"`);
    const sessionPayload = { sub: adminId, role: 'ADMIN', session_version: parseInt(svOut.trim(), 10) || 1 };
    const cookieVal = await encrypt(sessionPayload);
    const headers = { 'Cookie': 'app_session=' + cookieVal, 'Content-Type': 'application/json' };

    console.log("\n1. Test: Carrier Save (Create/Patch)");
    let c1 = await fetch('http://localhost:3000/api/carriers', {
        method: 'POST', headers, body: JSON.stringify({
            name: 'ZZ_BugSweep_Carrier_' + Math.random().toString(36).substring(7),
            agency_commission_rate: 100,
            advanceable_months: 9
        })
    });
    let c1Json = await c1.json();
    console.log("Carrier Create -> Status:", c1.status);
    console.log(c1Json);

    if(c1.status === 200 || c1.status === 201) {
        let carrierId = c1Json.id;

        console.log("\n2. Test: Mapping create/edit");
        let m1 = await fetch('http://localhost:3000/api/admin/compensation/mappings', {
            method: 'POST', headers, body: JSON.stringify({
                carrier_id: carrierId,
                crm_product_type: 'TERM',
                schedule_product_code: 'TRM-123'
            })
        });
        let m1Json = await m1.json();
        console.log("Mapping Create -> Status:", m1.status);
        console.log(m1Json);

        if(m1.status === 200 || m1.status === 201) {
            let mappingId = m1Json.id;

            console.log("\n3. Test: Schedule/matrix create/edit");
            let s1 = await fetch('http://localhost:3000/api/admin/compensation/schedules', {
                method: 'POST', headers, body: JSON.stringify({
                    carrier_product_mapping_id: mappingId,
                    contract_level: 65,
                    min_age: '',
                    max_age: '',
                    term_years: '',
                    product_variant: '',
                    agency_comp_percent: 100,
                    advance_months: 9,
                    effective_start_date: '2026-01-01',
                    effective_end_date: ''
                })
            });
            let s1Json = await s1.json();
            console.log("Schedule Create -> Status:", s1.status);
            console.log(s1Json);

            if(s1.status === 200 || s1.status === 201) {
                let schedId = s1Json.id;
                console.log("\n4. Test: Schedule update empty fields");
                let s2 = await fetch(`http://localhost:3000/api/admin/compensation/schedules`, {
                    method: 'PATCH', headers, body: JSON.stringify({
                        id: schedId,
                        effective_end_date: ''
                    })
                });
                console.log("Schedule Edit -> Status:", s2.status);
                console.log(await s2.json());
            }
        }
    }
}
runTest().catch(console.error);
