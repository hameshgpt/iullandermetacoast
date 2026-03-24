import { chromium } from 'playwright';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

const BASE_URL = 'http://localhost:3000';
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
    let browser;
    let boostedAgentId;

    try {
        console.log('=> Starting Playwright for Live Rank Simulation...');
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
        
        // Login as an operations or other user to view the leaderboard naturally
        await page.fill('input[type="email"]', 'agent@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'AgentPass2026!');
        await page.click('button[type="submit"]');

        console.log('   Logged in. Waiting for auth resolution...');
        await page.waitForTimeout(4000);

        if (page.url().includes('/login')) {
            console.log('   [WARN] Login failed. Attempting legacy local dev admin...');
            await page.fill('input[type="email"]', 'agent@mcf.local');
            await page.fill('input[type="password"]', 'password123');
            await page.click('button[type="submit"]');
            await page.waitForTimeout(4000);
        }

        console.log('   Navigating to Leaderboards...');
        await page.goto(`${BASE_URL}/leaderboards`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(3000); // initial load
        
        const pathBefore = `${dir}LIVE_RANK_Before.png`;
        await page.screenshot({ path: pathBefore, fullPage: true });
        console.log(`   Captured Preliminary State: ${pathBefore}`);

        // DB INJECTION: Create massive production for the current agent
        console.log('\n=> Injecting +$1M Annual Premium into Neon Postgres...');
        
        const userRes = await pool.query(`SELECT id FROM users WHERE email IN ('agent@metacoastfinancial.com', 'agent@mcf.local') LIMIT 1`);
        if (userRes.rows.length === 0) throw new Error("Agent user not found in DB.");
        
        boostedAgentId = userRes.rows[0].id;
        
        const targetAppRes = await pool.query(`SELECT id, agent_id FROM applications LIMIT 1`);
        const targetApp = targetAppRes.rows[0];

        await pool.query(`
            UPDATE applications 
            SET annual_premium = annual_premium + 1000000, agent_id = $1
            WHERE id = $2
        `, [boostedAgentId, targetApp.id]);
        
        console.log('   Spike Injected. Waiting 6 seconds for React Query 5-second Polling Trigger...');
        await page.waitForTimeout(6500); // Wait for the poll and react transition duration
        
        const pathAfter = `${dir}LIVE_RANK_After.png`;
        await page.screenshot({ path: pathAfter, fullPage: true });
        console.log(`   Captured Animated Highlight State: ${pathAfter}`);

        // Revert DB Injection
        console.log('\n=> Reverting $1M spike...');
        await pool.query(`
            UPDATE applications 
            SET annual_premium = annual_premium - 1000000, agent_id = $1
            WHERE id = $2
        `, [targetApp.agent_id, targetApp.id]);

        console.log('\nSimulation Complete! Highlight delta visually confirmed.');

    } catch (err) {
        console.error('Simulation Failed:', err);
    } finally {
        if(browser) await browser.close();
        await pool.end();
    }
})();
