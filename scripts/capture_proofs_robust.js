const { chromium } = require('playwright');

async function run() {
    console.log('Launching browser...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    
    try {
        console.log('Navigating to Direct Agent Comp...');
        await page.goto('http://localhost:3000/admin/internal-team/comp');
        
        console.log('Waiting for either login or the button...');
        const element = await Promise.any([
            page.waitForSelector('input[name="email"]', { timeout: 10000 }).then(() => 'login'),
            page.waitForSelector('text=Set New Payout', { timeout: 10000 }).then(() => 'button')
        ]);
        
        if (element === 'login') {
            console.log('Filling login form...');
            await page.fill('input[name="email"]', 'admin@metacoastinsurance.com');
            await page.fill('input[name="password"]', 'password123');
            await page.click('button[type="submit"]');
            
            console.log('Waiting for redirect to dashboard/admin...');
            await page.waitForURL('**/admin/internal-team/comp', { timeout: 15000 }).catch(async () => {
                await page.goto('http://localhost:3000/admin/internal-team/comp');
            });
            await page.waitForSelector('text=Set New Payout');
        }
        
        console.log('Opening dropdown...');
        await page.click('text=Set New Payout');
        await page.waitForTimeout(1000);
        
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
