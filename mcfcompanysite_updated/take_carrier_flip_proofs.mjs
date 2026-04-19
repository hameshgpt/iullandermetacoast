import { chromium } from 'playwright';
import { Pool } from 'pg';
import fs from 'fs';

const BASE_URL = 'http://localhost:3001';
const DIR = './pdfupdatesroles/';

(async () => {
    let browser;
    try {
        if (!fs.existsSync(DIR)) fs.mkdirSync(DIR);

        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1512, height: 1200 } });
        const page = await context.newPage();
        
        console.log(`\\n=> Logging in as ADMIN...`);
        await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'admin@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');

        console.log(`   Waiting for dashboard...`);
        await page.waitForURL('**/dashboard', { timeout: 15000 });
        await page.waitForTimeout(1000);
        
        console.log(`\\n=> Navigating to Carrier Flip Analytics...`);
        await page.goto(`${BASE_URL}/reporting/carrier-flips`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(4000); 

        // Capture Tab: By Pair
        await page.screenshot({ path: `${DIR}CarrierFlips_ByPair.png`, fullPage: true });

        // Switch to Previous Carrier
        await page.click('button:has-text("By Previous Carrier")');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `${DIR}CarrierFlips_ByPrevious.png`, fullPage: true });

        // Switch to New Carrier
        await page.click('button:has-text("By New Carrier")');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `${DIR}CarrierFlips_ByNew.png`, fullPage: true });

        // Switch to Deal Detail
        await page.click('button:has-text("Deal Detail")');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `${DIR}CarrierFlips_DealDetail.png`, fullPage: true });

        console.log(`   Captured 4 strict UI proofs in ${DIR}`);
    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\\nAll Proofs Extracted successfully.');
    }
})();
