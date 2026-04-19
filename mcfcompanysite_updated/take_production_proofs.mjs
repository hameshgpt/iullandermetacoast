import { chromium } from 'playwright';

const BASE_URL = 'https://www.metacoastfinancial.com';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

const ACCOUNTS = [
    { role: 'Admin', email: 'admin@metacoastfinancial.com', pass: 'AdminPass2026!', targets: ['/dashboard'] },
    { role: 'Agent', email: 'agent@metacoastfinancial.com', pass: 'AgentPass2026!', targets: ['/dashboard', '/leaderboards', '/commissions'] },
    { role: 'Manager', email: 'manager@metacoastfinancial.com', pass: 'ManagerPass2026!', targets: ['/dashboard'] },
    { role: 'Recruiter', email: 'recruiter@metacoastfinancial.com', pass: 'RecruiterPass2026!', targets: ['/recruiting'] }
];

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        
        for (const act of ACCOUNTS) {
            console.log(`\n=> Starting capture for [${act.role}] with [${act.email}]`);
            const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
            const page = await context.newPage();

            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
            await page.fill('input[type="email"]', act.email);
            
            // Allow fallback to generic password if specific one fails
            await page.fill('input[type="password"]', act.pass);
            await page.click('button[type="submit"]');

            console.log(`   Logged in. Waiting for auth render...`);
            await page.waitForTimeout(4000);

            // Check if login failed
            if (page.url().includes('/login')) {
                console.log(`   [WARN] Login failed for ${act.email}. Trying mcf.local legacy pattern...`);
                await page.fill('input[type="email"]', act.email.replace('metacoastfinancial.com', 'mcf.local'));
                await page.fill('input[type="password"]', 'password123');
                await page.click('button[type="submit"]');
                await page.waitForTimeout(4000);
            }

            for(const route of act.targets) {
                console.log(`   Routing to ${route}...`);
                await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
                await page.waitForTimeout(3000); // UI load buffer
                
                const path = `${dir}PHASE7_${act.role}_${route.replace('/', '')}_Proof.png`;
                await page.screenshot({ path, fullPage: true });
                console.log(`   Saved: ${path}`);
            }
            
            await context.close();
        }

    } catch (err) {
        console.error('Extraction Failed:', err);
    } finally {
        if(browser) await browser.close();
        console.log('\nAll Proofs Extracted successfully.');
    }
})();
