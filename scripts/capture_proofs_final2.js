const { chromium } = require('playwright');

async function run() {
    console.log('Launching browser...');
    const browser = await chromium.launch({ headless: true });
    // Use default context which might have persistent storage if playwright configures it,
    // actually newContext() is fresh but maybe NextAuth uses localStorage? No, it uses cookies.
    // Let's just go to the target page directly.
    const context = await browser.newContext();
    const page = await context.newPage();
    
    try {
        console.log('Navigating to target page...');
        await page.goto('http://localhost:3000/admin/internal-team/comp', { waitUntil: 'networkidle' });
        
        let url = page.url();
        console.log('Current URL is:', url);
        
        if (url.includes('/auth') || url.includes('/login')) {
            console.log('Filling login form...');
            await page.fill('input[name="email"]', 'admin@metacoastinsurance.com');
            await page.fill('input[name="password"]', 'password123');
            await page.click('button[type="submit"]');
            
            console.log('Waiting for login to complete...');
            await page.waitForURL('**/admin/internal-team/comp');
            console.log('Navigated back to target page.');
        }
        
        console.log('Opening dropdown...');
        // Wait for the Set New Payout button
        await page.waitForSelector('text=Set New Payout');
        await page.click('text=Set New Payout');
        await page.waitForTimeout(1000);
        
        // Wait for select
        await page.waitForSelector('select');
        await page.click('select');
        await page.waitForTimeout(1000);
        
        await page.screenshot({ path: 'direct_agent_comp_dropdown_no_admin.png', fullPage: true });
        console.log('Captured direct_agent_comp_dropdown_no_admin.png');
        
    } catch (e) {
        console.error('Error during capture:', e);
        await page.screenshot({ path: 'error_screenshot.png', fullPage: true });
    } finally {
        await browser.close();
    }
}
run();
