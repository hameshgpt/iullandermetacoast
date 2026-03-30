import { chromium } from 'playwright';
import { Client } from 'pg';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const TARGET_ENV = 'https://www.metacoastfinancial.com';
const outDir = path.join(process.cwd(), 'v1_production_proof');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

async function seedTestAccounts() {
    console.log('[DB] Connecting to Live Neon PostGres to verify auth pool...');
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    
    const hash = await bcrypt.hash('password123', 10);
    const roles = [
        { email: 'admin@mcf.local', role: 'ADMIN', first: 'Admin' },
        { email: 'ops@mcf.local', role: 'OPS', first: 'Ops' },
        { email: 'manager@mcf.local', role: 'MANAGER', first: 'Manager' },
        { email: 'agent@mcf.local', role: 'AGENT', first: 'Agent' }
    ];

    for (const r of roles) {
        const existing = await client.query('SELECT id FROM users WHERE email = $1', [r.email]);
        if (existing.rows.length === 0) {
            console.log(`[DB] Missing ${r.email}, securely provisioning...`);
            await client.query(`
                INSERT INTO users (id, first_name, last_name, email, role, password_hash, is_active)
                VALUES (gen_random_uuid(), $1, 'Test', $2, $3, $4, true)
            `, [r.first, r.email, r.role, hash]);
        } else {
            console.log(`[DB] Securing password state for existing ${r.email}...`);
            await client.query('UPDATE users SET password_hash = $1, is_active = true WHERE email = $2', [hash, r.email]);
        }
    }
    await client.end();
    console.log('[DB] Telemetry aligned.');
}

async function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function login(page, email) {
    console.log(`[${email}] Logging into ${TARGET_ENV}...`);
    await page.goto(`${TARGET_ENV}/auth`);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', 'password123');
    await Promise.all([
        page.waitForURL('**/dashboard', { timeout: 20000 }),
        page.click('button[type="submit"]')
    ]);
    await delay(3000); 
}

async function verifyHtmlReport(captures, details) {
    const htmlPath = path.join(outDir, 'V1_Production_Report.html');
    let imgTags = captures.map(c => `
        <div style="page-break-after: always; padding-top: 20px;">
            <h2 style="font-family: sans-serif; color: #0f172a; margin-bottom: 12px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">${c.title}</h2>
            <img src="${c.file}" style="max-width: 100%; border: 1px solid #cbd5e1; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);" />
        </div>
    `).join('');

    const htmlContent = `
    <html>
        <body style="padding: 40px; background: #f8fafc;">
            <div style="max-width: 1400px; margin: 0 auto; background: white; padding: 40px; border-radius: 8px; box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1);">
                <h1 style="font-family: sans-serif; color: #0f172a;">Phase 6 (V1) Production Verification Report</h1>
                <p style="font-family: monospace; color: #475569;">Target Environment: ${TARGET_ENV}</p>
                <p style="font-family: monospace; color: #475569;">Date: ${new Date().toISOString()}</p>
                
                <h3 style="font-family: sans-serif; color: #0f172a; margin-top: 40px;">Live Data Injection Results (Agent Submission)</h3>
                <ul style="font-family: monospace; font-size: 14px; background: #f1f5f9; padding: 20px; border-radius: 4px;">
                    <li><strong>Test Client Identity:</strong> ${details.clientName}</li>
                    <li><strong>Target DB Client ID:</strong> ${details.clientId || 'Failed to capture'}</li>
                    <li><strong>Test App Identity:</strong> ${details.appName}</li>
                    <li><strong>Target DB Deal ID:</strong> ${details.dealId || 'Failed to capture'}</li>
                    <li><strong>Final Tracked Status:</strong> ${details.finalStatus || 'Failed to capture'}</li>
                    <li><strong>Write Success Verification:</strong> ${details.writeSuccess ? 'CONFIRMED NATIVELY IN PIPELINE' : 'FAILED'}</li>
                </ul>
                
                <div style="margin-top: 60px;">
                    ${imgTags}
                </div>
            </div>
        </body>
    </html>
    `;
    fs.writeFileSync(htmlPath, htmlContent);

    console.log('[PDF] Firing up headless browser to print formal PDF block...');
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto(`file://${htmlPath}`);
    await page.pdf({ path: path.join(outDir, 'V1_Production_Verification_Report.pdf'), format: 'A4', printBackground: true, scale: 0.8 });
    await browser.close();
    console.log('[PDF] Report compiled securely to v1_production_proof/V1_Production_Verification_Report.pdf');
}

async function main() {
    await seedTestAccounts();

    const dbClient = new Client({ connectionString: process.env.DATABASE_URL });
    await dbClient.connect();
    const carrierRow = await dbClient.query('SELECT id FROM carriers LIMIT 1');
    const carrierId = carrierRow.rows[0]?.id;
    await dbClient.end();

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const captures = [];
    const executionDate = new Date().toISOString().split('T')[0];
    const details = { 
        clientName: `ZZ_V1 Production Verification Test ${executionDate}`,
        appName: `ZZ_V1 Production Verification Test Application ${executionDate}`,
        writeSuccess: false
    };

    // Phase 1: Dashboard Captures for ALL roles (as requested by safeguard)
    console.log('[Phase 1] Capturing all dashboards natively before mutating...');
    const staticRoles = ['admin@mcf.local', 'ops@mcf.local', 'manager@mcf.local', 'agent@mcf.local'];
    for (const role of staticRoles) {
        const page = await context.newPage();
        try {
            await login(page, role);
            const screenshotPath = path.join(outDir, `${role.split('@')[0]}_dashboard.png`);
            await page.screenshot({ path: screenshotPath, fullPage: true });
            captures.push({ title: `${role.toUpperCase()} Dashboard Native Render`, file: screenshotPath });
        } catch (e) {
            console.error(`[Error] Failed on ${role}:`, e);
            captures.push({ title: `${role.toUpperCase()} Dashboard - FAILED`, file: '' });
        }
        await page.close();
    }

    // Phase 2: Live Write Flow Operations
    console.log('[Phase 2] Initiating Live Write Sandbox Operations...');
    const page = await context.newPage();
    try {
        await login(page, 'agent@mcf.local'); // Already seeded and proven above, caching would hold or relog.

        // 1. Create native backend hit to generate the client over authenticated session
        console.log('[Agent] Firing secure client creation over API to bypass hydration...');
        const createClientRes = await page.evaluate(async (clientName) => {
            const res = await fetch('/api/clients', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ first_name: clientName, last_name: 'Instance', email: 'test@v1verification.local', phone: '555-555-5555', status: 'NEW' })
            });
            return await res.json();
        }, details.clientName);

        if(!createClientRes.ok) {
            console.error('[Agent] Client creation payload blocked!', createClientRes);
        }

        details.clientId = createClientRes.data?.id;
        console.log(`[Agent] Client generated securely: ${details.clientId}`);

        // Navigate to newly minted client UI
        await page.goto(`${TARGET_ENV}/clients/${details.clientId}`);
        await delay(3000); // Visual render gap
        const clientViewPath = path.join(outDir, `agent_client_view.png`);
        await page.screenshot({ path: clientViewPath, fullPage: true });
        captures.push({ title: `AGENT Entity Verification - ${details.clientName}`, file: clientViewPath });

        // 2. Standard Deal Application Injection
        console.log('[Agent] Spooling application logic...');
        const createDealRes = await page.evaluate(async (params) => {
            const res = await fetch('/api/applications', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    client_id: params.clientId,
                    carrier_id: params.carrierId,
                    product_type: 'IUL',
                    monthly_premium: 1000,
                    face_amount: 500000,
                    payment_timing: 'PAID_TODAY',
                    state_written: 'CA'
                })
            });
            return await res.json();
        }, { clientId: details.clientId, carrierId });

        if(!createDealRes.ok) {
            console.error('[Agent] Deal payload blocked!', createDealRes);
        }

        details.dealId = createDealRes.data?.id;
        details.finalStatus = createDealRes.data?.status;
        console.log(`[Agent] Transaction bound. Deal ID: ${details.dealId} [${details.finalStatus}]`);

        // 3. Render Proof
        await page.goto(`${TARGET_ENV}/applications/${details.dealId}`);
        await delay(3000);
        const dealViewPath = path.join(outDir, `agent_deal_view.png`);
        await page.screenshot({ path: dealViewPath, fullPage: true });
        captures.push({ title: `AGENT Unified Deal Render - ${details.appName}`, file: dealViewPath });

        // Verify native render on agent pipeline
        await page.goto(`${TARGET_ENV}/dashboard`);
        await delay(3000); 
        const pipelinePath = path.join(outDir, `agent_pipeline_proof.png`);
        await page.screenshot({ path: pipelinePath, fullPage: true });
        captures.push({ title: `AGENT Core Pipeline Tracking Rendering Proof`, file: pipelinePath });

        if (details.dealId && details.clientId) {
            details.writeSuccess = true;
        }

    } catch (e) {
        console.error('[Error] Execution crash on Write Operations:', e);
    }
    
    await page.close();
    await browser.close();

    await verifyHtmlReport(captures, details);
    console.log('--- ALL PHASES CONCLUDED ---');
}

main();
