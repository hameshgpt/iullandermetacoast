const { chromium } = require('playwright');

async function run() {
    console.log('Launching browser...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    
    try {
        console.log('Navigating to root...');
        await page.goto('http://localhost:3000');
        await page.waitForTimeout(2000);
        
        const url = page.url();
        if (url.includes('/login')) {
            console.log('Filling login form...');
            await page.fill('input[type="email"]', 'admin@metacoastinsurance.com');
            await page.fill('input[type="password"]', 'password123');
            await page.click('button[type="submit"]');
            
            console.log('Waiting for login to complete...');
            await page.waitForURL('**/dashboard');
        }
        
        console.log('Navigating to Direct Agent Comp...');
        await page.goto('http://localhost:3000/admin/internal-team/comp');
        await page.waitForTimeout(2000);
        
        console.log('Opening dropdown...');
        await page.locator('button', { hasText: 'Set New Payout' }).click();
        await page.waitForTimeout(1000);
        
        // Open the select by clicking it
        await page.locator('select').first().click();
        await page.waitForTimeout(1000);
        
        await page.screenshot({ path: 'direct_agent_comp_dropdown_no_admin.png', fullPage: true });
        console.log('Captured direct_agent_comp_dropdown_no_admin.png');
        
    } catch (e) {
        console.error('Error during capture:', e);
    } finally {
        await browser.close();
    }
}
run();
