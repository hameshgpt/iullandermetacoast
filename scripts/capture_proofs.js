const { chromium } = require('playwright');

async function run() {
    console.log('Launching browser...');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    
    try {
        console.log('Navigating to login...');
        await page.goto('http://localhost:3000/login');
        
        console.log('Filling login form...');
        await page.fill('input[type="email"]', 'admin@metacoastinsurance.com');
        await page.fill('input[type="password"]', 'password123');
        await page.click('button[type="submit"]');
        
        console.log('Waiting for login to complete...');
        await page.waitForURL('**/dashboard');
        
        console.log('Navigating to User Management...');
        await page.goto('http://localhost:3000/admin/users');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'user_management_platform_only.png', fullPage: true });
        console.log('Captured user_management_platform_only.png');
        
        console.log('Navigating to Meta Coast HQ...');
        await page.goto('http://localhost:3000/admin/internal-team');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'meta_coast_hq_internal_team_admin_master_admin.png', fullPage: true });
        console.log('Captured meta_coast_hq_internal_team_admin_master_admin.png');
        
        console.log('Navigating to Direct Agent Comp...');
        await page.goto('http://localhost:3000/admin/internal-team/comp');
        await page.waitForTimeout(2000);
        
        console.log('Opening dropdown...');
        await page.click('text=Set New Payout');
        await page.waitForTimeout(500);
        
        await page.screenshot({ path: 'direct_agent_comp_dropdown_no_admin.png', fullPage: true });
        console.log('Captured direct_agent_comp_dropdown_no_admin.png');
        
    } catch (e) {
        console.error('Error during capture:', e);
    } finally {
        await browser.close();
    }
}
run();
