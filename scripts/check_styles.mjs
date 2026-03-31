import { chromium } from 'playwright';

(async () => {
    async function checkEnv(url, name) {
        console.log(`\n--- Checking ${name} ---`);
        const browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();
        
        try {
            await page.goto(`${url}/auth`);
            await page.fill('input[type="email"]', 'admin@mcf.local');
            await page.fill('input[type="password"]', 'password123');
            await page.click('button[type="submit"]');
            
            await page.waitForURL('**/dashboard', { timeout: 15000 });
            await page.waitForTimeout(3000); 

            // Extract styles
            const styles = await page.evaluate(() => {
                const body = window.getComputedStyle(document.body);
                const sidebar = document.querySelector('aside') ? window.getComputedStyle(document.querySelector('aside')) : null;
                const topbar = document.querySelector('header') ? window.getComputedStyle(document.querySelector('header')) : null;
                const primaryButton = document.querySelector('button') ? window.getComputedStyle(document.querySelector('button')) : null;
                const statsCards = Array.from(document.querySelectorAll('.card, [data-testid="stat-card"]')).map(el => window.getComputedStyle(el).backgroundColor);
                
                return {
                    bodyBg: body.backgroundColor,
                    bodyColor: body.color,
                    sidebarBg: sidebar ? sidebar.backgroundColor : 'no sidebar',
                    topbarBg: topbar ? topbar.backgroundColor : 'no topbar',
                    primaryButtonBg: primaryButton ? primaryButton.backgroundColor : 'no button',
                    statsCardsBgs: statsCards
                };
            });
            console.log(JSON.stringify(styles, null, 2));

            // Save HTML
            const html = await page.content();
            const fs = require('fs');
            fs.writeFileSync(`/Users/alexsiegel/mcfcompanysite/${name}_dashboard.html`, html);
            console.log(`Saved HTML to ${name}_dashboard.html`);
            await page.screenshot({ path: `/Users/alexsiegel/mcfcompanysite/${name}_dashboard.png`, fullPage: true });

        } catch(e) {
            console.error(`Error on ${name}:`, e.message);
        }
        await browser.close();
    }

    await checkEnv('https://mcfcompanysite.vercel.app', 'prod');
    // For local, we need it running, but I can just check prod first.
})();
