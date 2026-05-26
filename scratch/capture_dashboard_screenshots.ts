/**
 * Puppeteer screenshots for Call Performance, Carrier Replacement, and Campaign ROI
 */
import puppeteer from 'puppeteer';
import { SignJWT } from 'jose';
import { Client } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

const SECRET = 'mcf-fallback-secure-secret-key-prod-0123';
const PROOF_DIR = path.join(process.cwd(), 'scratch', 'dashboard_cleanup_proof');
const ARTIFACT_DIR = '/Users/alexsiegel/.gemini/antigravity/brain/13462d7f-d0bb-4dde-ac0f-506b251406bf';

async function run() {
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    const { rows: [admin] } = await c.query("SELECT id, role, session_version FROM users WHERE role = 'ADMIN' AND is_active = true LIMIT 1");
    await c.end();

    const secret = new TextEncoder().encode(SECRET);
    const jwt = await new SignJWT({ sub: admin.id, role: admin.role, session_version: admin.session_version })
        .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(secret);

    const browser = await puppeteer.launch({
        headless: 'new' as any,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1200'],
        defaultViewport: { width: 1920, height: 1200 }
    });

    const page = await browser.newPage();
    await page.setCookie({
        name: 'app_session', value: jwt, domain: 'localhost',
        path: '/', httpOnly: true, secure: false, sameSite: 'Lax'
    });

    try {
        // 1. Call Performance
        console.log('Capturing Call Performance...');
        await page.goto('http://localhost:3000/admin/marketing/call-performance?period=all&groupBy=agent', {
            waitUntil: 'networkidle2', timeout: 60000
        });
        await new Promise(r => setTimeout(r, 4000));
        const cpPath = path.join(PROOF_DIR, 'call_performance_live_screenshot_after_fix.png');
        await page.screenshot({ path: cpPath, fullPage: true });
        fs.copyFileSync(cpPath, path.join(ARTIFACT_DIR, 'call_performance_live_screenshot_after_fix.png'));
        console.log('  ✓ Call Performance screenshot saved');

        // 2. Carrier Replacement
        console.log('Capturing Carrier Replacement...');
        await page.goto('http://localhost:3000/admin/marketing/carrier-replacement?period=ALL_TIME', {
            waitUntil: 'networkidle2', timeout: 60000
        });
        await new Promise(r => setTimeout(r, 4000));
        const crPath = path.join(PROOF_DIR, 'carrier_replacement_live_screenshot_after_fix.png');
        await page.screenshot({ path: crPath, fullPage: true });
        fs.copyFileSync(crPath, path.join(ARTIFACT_DIR, 'carrier_replacement_live_screenshot_after_fix.png'));
        console.log('  ✓ Carrier Replacement screenshot saved');

        // 3. Campaign ROI
        console.log('Capturing Campaign ROI...');
        await page.goto('http://localhost:3000/admin/marketing/campaign-roi?period=ALL_TIME', {
            waitUntil: 'networkidle2', timeout: 60000
        });
        await new Promise(r => setTimeout(r, 4000));
        const roiPath = path.join(PROOF_DIR, 'campaign_roi_live_screenshot_after_fix.png');
        await page.screenshot({ path: roiPath, fullPage: true });
        fs.copyFileSync(roiPath, path.join(ARTIFACT_DIR, 'campaign_roi_live_screenshot_after_fix.png'));
        console.log('  ✓ Campaign ROI screenshot saved');

        console.log('\nAll screenshots captured.');

    } catch (e) {
        console.error('Error:', (e as Error).message);
        try { await page.screenshot({ path: path.join(PROOF_DIR, 'error.png'), fullPage: true }); } catch (_) {}
    } finally {
        await browser.close();
    }
}

run().catch(e => console.error('FATAL:', e));
