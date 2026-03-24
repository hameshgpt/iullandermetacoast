import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:3001';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        
        console.log(`\n=> Starting 'BEFORE' capture for Phase Final`);
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        // Admin Capture
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        await page.fill('input[type="email"]', 'alex.sterling@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');

        console.log(`   Admin logged in. Waiting for auth render...`);
        await page.waitForTimeout(4000);
        await page.screenshot({ path: `${dir}FINAL_BEFORE_AdminDashboard_Proof.png`, fullPage: true });
        console.log(`   Saved: FINAL_BEFORE_AdminDashboard_Proof.png`);
        
        // Agent Capture
        // First logout the Admin
        await page.goto(`${BASE_URL}/logout`, { waitUntil: 'networkidle' });
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });

        await page.fill('input[type="email"]', 'jordan.belfort@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'StandardPass2026!');
        await page.click('button[type="submit"]');

        console.log(`   Agent logged in.`);
        await page.waitForTimeout(4000);

        const targets = [
            { route: '/dashboard', label: 'FINAL_BEFORE_AgentDashboard' },
            { route: '/leaderboards', label: 'FINAL_BEFORE_Leaderboard' },
            { route: '/commissions', label: 'FINAL_BEFORE_Earnings' },
            { route: '/clients/new', label: 'FINAL_BEFORE_AddClient' }
        ];

        for(const t of targets) {
            console.log(`   Routing to ${t.route}...`);
            await page.goto(`${BASE_URL}${t.route}`, { waitUntil: 'networkidle' });
            await page.waitForTimeout(3000); 
            
            const path = `${dir}${t.label}_Proof.png`;
            await page.screenshot({ path, fullPage: true });
            console.log(`   Saved: ${path}`);
        }
        
        await context.close();

    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\nAll BEFORE Proofs Extracted successfully.');
    }
})();
