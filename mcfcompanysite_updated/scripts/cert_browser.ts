import { chromium } from 'playwright';
import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/cert_browser_proof.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function getRoleSession(role: string, status: string = 'ACTIVE') {
    const { stdout } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id, session_version FROM users WHERE role='${role}' AND status='${status}' LIMIT 1"`);
    const parts = stdout.trim().split('|');
    if (!parts[0]) return null;
    return { token: await encrypt({ sub: parts[0], role, session_version: parseInt(parts[1] || '1', 10) }), id: parts[0] };
}

async function warmUp(url: string, token: string) {
    console.log(`Warming ${url}...`);
    try { await fetch(url, { headers: { Cookie: 'app_session=' + token } }); } catch (e) { }
}

async function runBrowserSuite() {
    const evidence: any[] = [];
    const rnd = Date.now().toString().slice(-6);

    const admin = await getRoleSession('ADMIN');
    if (!admin) throw new Error("Could not acquire ADMIN role session tokens");

    const { stdout: carrierOut } = await exec(`psql "$DATABASE_URL" -tA -c "INSERT INTO carriers (name) VALUES ('Browser_Carrier_${rnd}') RETURNING id"`);
    let carrierId = carrierOut.trim().split('\n')[0].trim();

    const browser = await chromium.launch({ headless: true });

    // --- A. Browser Create Client ---
    try {
        const ctx = await browser.newContext();
        await ctx.addCookies([{ name: 'app_session', value: admin.token, domain: 'localhost', path: '/', secure: false, httpOnly: true, sameSite: 'Lax' }]);
        const page = await ctx.newPage();

        let reqPayload: any, resBody: any, resStatus: number = 0;
        page.on('console', msg => console.log('PAGE LOG:', msg.text()));
        page.on('request', r => { if (r.url().includes('/api/clients') && r.method() === 'POST') reqPayload = r.postDataJSON() });
        page.on('response', async r => { if (r.url().includes('/api/clients') && r.request().method() === 'POST') { resStatus = r.status(); try { resBody = await r.json() } catch (e) { } } });

        await warmUp('http://localhost:3000/clients', admin.token);
        await page.goto('http://localhost:3000/clients', { waitUntil: 'domcontentloaded', timeout: 90000 });

        await page.waitForSelector('button:has-text("New Client")', { state: 'visible', timeout: 60000 });
        await page.click('button:has-text("New Client")');

        await page.waitForSelector('input[name="first_name"]', { state: 'visible', timeout: 60000 });

        await page.fill('input[name="first_name"]', 'Browser');
        const lastName = 'Client' + rnd;
        await page.fill('input[name="last_name"]', lastName);
        await page.fill('input[name="phone"]', '123-111-' + rnd.slice(-4));
        await page.selectOption('select[name="state"]', 'NY');

        const resPromise = page.waitForResponse(r => r.url().includes('/api/clients') && r.request().method() === 'POST', { timeout: 60000 });
        await page.click('button:has-text("Create Client")');
        await resPromise;
        // Wait for rendering success (Toast)
        const successToast = await page.waitForSelector('text="Client created"', { state: 'visible', timeout: 15000 });
        const successProof = successToast ? "VISIBLE_UI_CONFIRMATION" : "MISSING";

        const { stdout: db } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id FROM clients WHERE last_name='${lastName}' LIMIT 1"`);
        const rowId = db.trim();
        let auditRow = "N/A";
        if (rowId) {
            const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${rowId}' AND entity_type='CLIENT' ORDER BY created_at DESC LIMIT 1"`);
            auditRow = audit.trim();
        }

        evidence.push({
            test: "Browser Create Client",
            payload: reqPayload, response: { status: resStatus, body: resBody },
            db_row: rowId || 'null', audit_row: auditRow, ui_confirmation: successProof, 
            passFail: (rowId && successToast) ? "PASS" : "FAIL"
        });
        await ctx.close();
    } catch (e: any) { evidence.push({ test: "Browser Create Client", error: e.message, passFail: "FAIL" }); }

    // --- B. Browser Create Unified Deal ---
    try {
        const ctx = await browser.newContext();
        await ctx.addCookies([{ name: 'app_session', value: admin.token, domain: 'localhost', path: '/', secure: false, httpOnly: true, sameSite: 'Lax' }]);
        const page = await ctx.newPage();

        let reqPayload: any, resBody: any, resStatus: number = 0;
        page.on('request', r => { if (r.url().includes('/api/deals') && r.method() === 'POST') reqPayload = r.postDataJSON() });
        page.on('response', async r => { if (r.url().includes('/api/deals') && r.request().method() === 'POST') { resStatus = r.status(); try { resBody = await r.json() } catch (e) { } } });

        await warmUp('http://localhost:3000/clients/new', admin.token);
        await page.goto('http://localhost:3000/clients/new', { waitUntil: 'domcontentloaded', timeout: 90000 });

        await page.waitForSelector('input[name="first_name"]', { state: 'visible', timeout: 60000 });

        await page.fill('input[name="first_name"]', 'Browser');
        const lastName = 'Deal' + rnd;
        await page.fill('input[name="last_name"]', lastName);
        // Wait specifically for carrier loaded visually
        await page.waitForSelector('select[name="carrier_id"] option', { state: 'attached', timeout: 60000 });
        await page.selectOption('select[name="carrier_id"]', carrierId);

        await page.fill('input[name="phone"]', '123-222-' + rnd.slice(-4));
        await page.selectOption('select[name="state"]', 'CA');
        await page.fill('input[name="date_of_birth"]', '1980-08-08');
        await page.selectOption('select[name="product_type"]', 'TERM');
        await page.selectOption('select[name="term_years"]', '20');
        await page.fill('input[name="monthly_premium"]', '55');
        await page.selectOption('select[name="paid_today"]', 'YES');

        const resPromise = page.waitForResponse(r => r.url().includes('/api/deals') && r.request().method() === 'POST', { timeout: 60000 });
        await page.click('button:has-text("Create Client & Draft Deal")');
        await resPromise;
        
        const successToast = await page.waitForSelector('text="Client created and deal submitted."', { state: 'visible', timeout: 15000 });
        const successProof = successToast ? "VISIBLE_UI_CONFIRMATION" : "MISSING";

        const { stdout: db } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT c.id, a.id FROM clients c JOIN applications a ON a.client_id=c.id WHERE c.last_name='${lastName}' LIMIT 1"`);
        const rParts = db.trim().split('|');
        const clientId = rParts[0]; const appId = rParts[1];

        let auditRow = "N/A";
        if (appId) {
            const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${appId}' AND entity_type='APPLICATION' ORDER BY created_at DESC LIMIT 1"`);
            auditRow = audit.trim();
        }

        evidence.push({
            test: "Browser Create Unified Deal",
            payload: reqPayload, response: { status: resStatus, body: resBody },
            db_row: `Client: ${clientId || 'null'} | App: ${appId || 'null'}`, audit_row: auditRow, ui_confirmation: successProof, 
            passFail: (appId && successToast) ? "PASS" : "FAIL"
        });
        await ctx.close();
    } catch (e: any) { evidence.push({ test: "Browser Create Unified Deal", error: e.message, passFail: "FAIL" }); }

    // --- C. Browser Create Compensation Mapping ---
    let mapIdVal = null;
    let prodCodeVal = 'BMAP' + rnd;
    try {
        const ctx = await browser.newContext();
        await ctx.addCookies([{ name: 'app_session', value: admin.token, domain: 'localhost', path: '/', secure: false, httpOnly: true, sameSite: 'Lax' }]);
        const page = await ctx.newPage();

        let reqPayload: any, resBody: any, resStatus: number = 0;
        page.on('request', r => { if (r.url().includes('/api/admin/compensation/mappings') && r.method() === 'POST') reqPayload = r.postDataJSON() });
        // The mappings POST route
        page.on('response', async r => { if (r.url().includes('/api/admin/compensation/mappings') && r.request().method() === 'POST') { resStatus = r.status(); try { resBody = await r.json() } catch (e) { } } });

        await warmUp('http://localhost:3000/admin/compensation', admin.token);
        await page.goto('http://localhost:3000/admin/compensation', { waitUntil: 'domcontentloaded', timeout: 90000 });

        await page.waitForSelector('button:has-text("+ Bind Product Mapping")', { state: 'visible', timeout: 60000 });
        await page.click('button:has-text("+ Bind Product Mapping")');

        await page.waitForSelector('input[placeholder="e.g. T-100-BASE"]', { state: 'visible', timeout: 60000 });

        // Find mapping selects and inputs since they lack name attributes
        const compSelects = await page.$$('form select[required]');
        if (compSelects.length > 0) {
            await compSelects[0].selectOption(carrierId);
        }
        await page.fill('input[placeholder="e.g. TERM"]', 'TERM');
        await page.fill('input[placeholder="e.g. T-100-BASE"]', prodCodeVal);

        const resPromise = page.waitForResponse(r => r.url().includes('/api/admin/compensation/mappings') && r.request().method() === 'POST', { timeout: 60000 });
        await page.click('button:has-text("Save Binding")');
        await resPromise;
        // Wait for UI to update mapping table
        const successToast = await page.waitForSelector(`text="${prodCodeVal}"`, { state: 'visible', timeout: 15000 });
        const successProof = successToast ? "VISIBLE_UI_CONFIRMATION" : "MISSING";

        const { stdout: db } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id FROM carrier_product_mappings WHERE schedule_product_code='${prodCodeVal}' LIMIT 1"`);
        mapIdVal = db.trim();
        let auditRow = "N/A";
        if (mapIdVal) {
            const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${mapIdVal}' AND entity_type='COMMISSION' ORDER BY created_at DESC LIMIT 1"`);
            auditRow = audit.trim();
        }

        evidence.push({
            test: "Browser Create Compensation Mapping",
            payload: reqPayload, response: { status: resStatus, body: resBody },
            db_row: mapIdVal || 'null', audit_row: auditRow, ui_confirmation: successProof, 
            passFail: (mapIdVal && successToast) ? "PASS" : "FAIL"
        });
        await ctx.close();
    } catch (e: any) { evidence.push({ test: "Browser Create Compensation Mapping", error: e.message, passFail: "FAIL" }); }

    // --- D. Browser Create Compensation Schedule ---
    try {
        const ctx = await browser.newContext();
        await ctx.addCookies([{ name: 'app_session', value: admin.token, domain: 'localhost', path: '/', secure: false, httpOnly: true, sameSite: 'Lax' }]);
        const page = await ctx.newPage();

        let reqPayload: any, resBody: any, resStatus: number = 0;
        page.on('request', r => { if (r.url().includes('/api/admin/compensation/schedules') && r.method() === 'POST') reqPayload = r.postDataJSON() });
        page.on('response', async r => { if (r.url().includes('/api/admin/compensation/schedules') && r.request().method() === 'POST') { resStatus = r.status(); try { resBody = await r.json() } catch (e) { } } });

        await warmUp('http://localhost:3000/admin/compensation', admin.token);
        await page.goto('http://localhost:3000/admin/compensation', { waitUntil: 'domcontentloaded', timeout: 90000 });

        // The tab handles active state, so we look for exactly the word Schedule Matrices
        await page.waitForSelector('button:has-text("Schedule Matrices")', { state: 'visible', timeout: 60000 });
        await page.click('button:has-text("Schedule Matrices")');

        await page.waitForSelector('button:has-text("+ Deploy Matrix Row")', { state: 'visible', timeout: 60000 });
        await page.click('button:has-text("+ Deploy Matrix Row")');

        // Note: Playwright can struggle with headless select elements dynamically populated.
        await page.waitForSelector('select[required] option', { state: 'attached', timeout: 60000 });

        // Find inputs using CSS since they are required but lack strict id markers.
        // The form has: Mapping Assignment (select), Contract Level (input), Agency Grid Comp (input), Agent Adv Mos (input)
        const inputs = await page.$$('form input[type="number"]');
        if (inputs.length >= 3) {
            await inputs[0].fill('80'); // Contract Level
            await inputs[1].fill('100'); // Agency Comp
            await inputs[2].fill('6'); // Adv Months
        }

        const selects = await page.$$('form select[required]');
        if (selects.length > 0 && mapIdVal) {
            await selects[0].selectOption(mapIdVal);
        }

        const resPromise = page.waitForResponse(r => r.url().includes('/api/admin/compensation/schedules') && r.request().method() === 'POST', { timeout: 60000 });
        await page.click('button:has-text("Deploy Matrix Logic")');
        await resPromise;
        const successToast = await page.waitForSelector('text="Schedule matrix block bound successfully"', { state: 'visible', timeout: 15000 });
        const successProof = successToast ? "VISIBLE_UI_CONFIRMATION" : "MISSING";

        const { stdout: db } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT id FROM compensation_schedules WHERE carrier_product_mapping_id='${mapIdVal}' LIMIT 1"`);
        const schedId = db.trim();
        let auditRow = "N/A";
        if (schedId) {
            const { stdout: audit } = await exec(`psql "$DATABASE_URL" -tA -c "SELECT entity_type, action_type FROM audit_logs WHERE entity_id='${schedId}' AND entity_type='COMMISSION' ORDER BY created_at DESC LIMIT 1"`);
            auditRow = audit.trim();
        }

        evidence.push({
            test: "Browser Create Compensation Schedule",
            payload: reqPayload, response: { status: resStatus, body: resBody },
            db_row: schedId || 'null', audit_row: auditRow, ui_confirmation: successProof, 
            passFail: (schedId && successToast) ? "PASS" : "FAIL"
        });
        await ctx.close();
    } catch (e: any) { evidence.push({ test: "Browser Create Compensation Schedule", error: e.message, passFail: "FAIL" }); }

    await browser.close();
    fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
    console.log("Browser UI Certification Suite Complete");
}

runBrowserSuite().catch(console.error);
