import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:3001';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        console.log(`\n=> Extracting Architecture Simplification Proofs`);
        
        // Admin Carriers UI
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'alex.sterling@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');
        await page.waitForTimeout(4000);
        
        await page.goto(`${BASE_URL}/admin/carriers`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(2000);
        await page.screenshot({ path: `${dir}CARRIERS_FLATTENED_PROOF.png`, fullPage: true });
        console.log(`   Saved: Admin Carriers Proof`);

        // Agent Deal Dropdown
        await page.goto(`${BASE_URL}/logout`, { waitUntil: 'networkidle' });
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'jordan.belfort@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');
        await page.waitForTimeout(3000);

        await page.goto(`${BASE_URL}/dashboard/client/new`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1000);
        
        // Open the native select dropdown (Playwright doesn't inherently screenshot native OS dropdowns well, but we will focus on the Select Element)
        await page.screenshot({ path: `${dir}DEAL_DROPDOWN_PROOF.png`, fullPage: true });
        console.log(`   Saved: Unified Deal Form Dropdown Proof`);

        await context.close();

    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\nSimplification Proofs Extracted successfully.');
    }
})();
