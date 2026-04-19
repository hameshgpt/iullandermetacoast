import { chromium } from 'playwright';
import { SignJWT } from 'jose';
import util from 'util';
import fs from 'fs';

const exec = util.promisify(require('child_process').exec);
const EVIDENCE_FILE = '/tmp/proof_browser.json';

async function encrypt(payload: any) {
    const key = new TextEncoder().encode(process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123');
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function runTest() {
    const evidence: any[] = [];
    const { stdout: adminIdOut } = await exec(`psql "$DATABASE_URL" -t -c "SELECT id FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1"`);
    const adminId = adminIdOut.trim();
    const token = await encrypt({ sub: adminId, role: 'ADMIN', session_version: 1 });

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    await context.addCookies([{ name: 'app_session', value: token, domain: 'localhost', path: '/', secure: false, httpOnly: true, sameSite: 'Lax' }]);
    
    const page = await context.newPage();
    let networkLogs: any[] = [];
    
    page.on('request', request => {
        if(request.url().includes('/api/deals') && request.method() === 'POST') {
            networkLogs.push({ url: request.url(), method: request.method(), payload: request.postData() });
        }
    });
    
    page.on('response', async response => {
        if(response.url().includes('/api/deals') && response.request().method() === 'POST') {
             try {
                const body = await response.json();
                networkLogs.push({ isResponse: true, status: response.status(), body });
             } catch(e) {}
        }
    });

    try {
        console.log("Navigating to /deals/new...");
        await page.goto('http://localhost:3000/deals/new');
        
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(2000); // give it time to load dynamic data

        console.log("Filling Client Info...");
        await page.fill('input[name="first_name"]', 'Upto');
        await page.fill('input[name="last_name"]', 'Standard');
        await page.fill('input[name="phone"]', '555-555-5555');
        await page.selectOption('select[name="state"]', 'NY');
        await page.fill('input[name="date_of_birth"]', '1980-01-01');

        console.log("Filling Selects. Waiting for Carriers to populate...");
        // Select Carrier (must find the first available)
        await page.waitForSelector('select[name="carrier_id"] option[value]:not([value=""])', { timeout: 10000 });
        const carrierOptions = await page.$$eval('select[name="carrier_id"] option[value]:not([value=""])', opts => opts.map(o => o.value));
        if(!carrierOptions.length) throw new Error("No carriers loaded");
        await page.selectOption('select[name="carrier_id"]', carrierOptions[0]);

        await page.selectOption('select[name="product_type"]', 'TERM');
        await page.selectOption('select[name="term_years"]', '10');

        console.log("Filling Financials...");
        await page.fill('input[name="face_amount"]', '250000');
        await page.fill('input[name="monthly_premium"]', '83.33');
        await page.selectOption('select[name="paid_today"]', 'YES');

        console.log("Submitting form...");
        await Promise.all([
             page.waitForResponse(r => r.url().includes('/api/deals'), { timeout: 15000 }),
             page.click('button[type="submit"]')
        ]);

        console.log("Waiting for DB and assertions...");
        await page.waitForTimeout(1000);
        
        const reqLog = networkLogs.find(l => l.payload);
        const resLog = networkLogs.find(l => l.isResponse);
        
        const { stdout: dbRes } = await exec(`psql "$DATABASE_URL" -t -c "SELECT c.first_name, a.monthly_premium, a.payment_timing FROM clients c JOIN policies a ON a.client_id = c.id WHERE c.first_name='Upto' AND c.last_name='Standard' ORDER BY c.created_at DESC LIMIT 1"`);

        evidence.push({
            workflow: "Unified Deal Creation (Browser UI Form)",
            browserSubmittedPayload: reqLog ? JSON.parse(reqLog.payload) : null,
            apiResponse: resLog,
            dbPersistedRow: dbRes.trim().split('|').map(s=>s.trim()),
            renderedSuccessURL: page.url()
        });

    } catch(e: any) {
        evidence.push({ error: String(e) });
    } finally {
        fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(evidence, null, 2));
        await browser.close();
    }
}
runTest().catch(console.error);
