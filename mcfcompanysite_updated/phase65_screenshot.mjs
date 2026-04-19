import { chromium } from 'playwright';
import { spawn } from 'child_process';

const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

async function waitForServer(url) {
    for (let i = 0; i < 30; i++) {
        try {
            await fetch(url);
            return true;
        } catch (e) {
            await new Promise(r => setTimeout(r, 1000));
        }
    }
    throw new Error('Server never booted');
}

(async () => {
    console.log('Spawning dev server...');
    const server = spawn('npm', ['run', 'dev'], { stdio: 'ignore', detached: true });
    
    try {
        console.log('Waiting for localhost:3000...');
        await waitForServer('http://localhost:3000');
        console.log('Server is UP. Launching browser...');
        
        const browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        console.log('Navigating to local login...');
        await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
        
        await page.fill('input[type="email"]', 'agent@metacoastfinancial.com');
        await page.fill('input[type="password"]', 'AgentPass2026!');
        await page.click('button[type="submit"]');

        console.log('Routing to local agent commissions...');
        await page.waitForTimeout(4000); // login buffer
        await page.goto('http://localhost:3000/commissions', { waitUntil: 'networkidle' });
        
        console.log('Snapping physical proof...');
        await page.waitForTimeout(4000); // map render buffer
        await page.screenshot({ path: `${dir}PHASE6_5_Agent_Earnings_Proof.png`, fullPage: true });

        await browser.close();
        console.log('Proof Extracted Successfully.');

    } catch (err) {
        console.error('Snapshot failed:', err);
    } finally {
        console.log('Killing dev server...');
        process.kill(-server.pid);
        process.exit(0);
    }
})();
