import { chromium } from 'playwright';

(async () => {
    console.log('Launching browser...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    
    console.log('Navigating to auth...');
    await page.goto('https://mcfcompanysite.vercel.app/auth');
    
    console.log('Logging in...');
    await page.fill('input[type="email"]', 'admin@mcf.local');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    
    console.log('Waiting for dashboard...');
    try {
        await page.waitForURL('**/dashboard', { timeout: 15000 });
        console.log('Reached dashboard, waiting for hydration...');
        await page.waitForTimeout(3000); // give it time to fully render styles
        
        await page.screenshot({ path: '/Users/alexsiegel/mcfcompanysite/prod_dashboard_check.png', fullPage: true });
        console.log('Screenshot saved to prod_dashboard_check.png');
    } catch (e) {
        console.log('Failed to reach dashboard or timeout:', e.message);
        await page.screenshot({ path: '/Users/alexsiegel/mcfcompanysite/prod_dashboard_error.png', fullPage: true });
        console.log('Error screenshot saved to prod_dashboard_error.png');
    }
    
    await browser.close();
})();
