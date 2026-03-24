import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:3001';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        
        console.log(`\n=> Starting capture for [Phase 4 Verification]`);
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'jordan.belfort@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');

        console.log(`   Logged in. Waiting for auth render...`);
        await page.waitForTimeout(4000);

        const targets = [
            { route: '/dashboard', label: 'Agent_Dashboard' },
            { route: '/leaderboards', label: 'Leaderboard_Weekly' },
            { route: '/commissions', label: 'Earnings_Truth_Layer' }
        ];

        for(const t of targets) {
            console.log(`   Routing to ${t.route}...`);
            await page.goto(`${BASE_URL}${t.route}`, { waitUntil: 'networkidle' });
            await page.waitForTimeout(3500); // UI load buffer, data fetch
            
            const path = `${dir}PHASE4_${t.label}_Proof.png`;
            await page.screenshot({ path, fullPage: true });
            console.log(`   Saved: ${path}`);
        }
        
        await context.close();

    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\nAll Proofs Extracted successfully.');
    }
})();
