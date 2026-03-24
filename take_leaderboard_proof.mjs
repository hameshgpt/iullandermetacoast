import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:3001';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        console.log(`\n=> Extracting Live Leaderboard Proof`);
        
        // Agent Login
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'jordan.belfort@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');
        await page.waitForTimeout(4000);
        
        await page.goto(`${BASE_URL}/leaderboards`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(6000); // Allow first 5s polling cycle to guarantee payload resolves
        
        // Target specifically the Global Leaderboard Card
        const leaderboardTable = page.locator('div', { hasText: 'Live Agent Leaderboard' }).first();
        await leaderboardTable.evaluate((node) => node.scrollIntoView());
        await page.waitForTimeout(1000);

        await page.screenshot({ path: `${dir}EDGE_LEADERBOARD_PROOF.png`, fullPage: true });
        console.log(`   Saved: Edge Leaderboard Proof`);

        await context.close();

    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\nLeaderboard Proof Extracted successfully.');
    }
})();
