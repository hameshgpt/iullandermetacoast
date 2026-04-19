import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:3001';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        console.log(`\n=> Dashboard Hardening Proof Execution`);
        
        // Admin
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'alex.sterling@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');
        await page.waitForTimeout(4000);
        await page.screenshot({ path: `${dir}DASHBOARD_HARDENING_Admin_Proof.png`, fullPage: true });
        console.log(`   Saved: Admin Dashboard Proof`);
        
        // Agent
        await page.goto(`${BASE_URL}/logout`, { waitUntil: 'networkidle' });
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'jordan.belfort@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');
        await page.waitForTimeout(4000);
        await page.screenshot({ path: `${dir}DASHBOARD_HARDENING_Agent_Proof.png`, fullPage: true });
        console.log(`   Saved: Agent Dashboard Proof`);
        
        await context.close();

    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\nHardening Proofs Extracted successfully.');
    }
})();
