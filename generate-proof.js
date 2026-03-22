const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const base = 'https://metacoastfinancial.com';
    
    if (!fs.existsSync('proof_assets')) fs.mkdirSync('proof_assets');

    try {
        console.log('1. Checking Favicon');
        const faviconRes = await page.goto(base + '/favicon.ico');
        const faviconStatus = faviconRes.status();
        fs.writeFileSync('proof_assets/favicon.txt', `Favicon Status: ${faviconStatus}`);

        console.log('2. Checking canonical Auth Redirect');
        await page.goto(base + '/login');
        await page.waitForURL('**/auth');
        await page.screenshot({ path: 'proof_assets/01_auth_redirected.png', fullPage: true });

        // helper to login
        const login = async (email, pass, expectedUrl = '**/dashboard') => {
            await page.goto(base + '/auth');
            await page.fill('input[type="email"]', email);
            await page.fill('input[type="password"]', pass);
            await page.click('button[type="submit"]');
            if (expectedUrl) {
                await page.waitForURL(expectedUrl, { timeout: 10000 });
            } else {
                await page.waitForTimeout(4000);
            }
        };

        console.log('3. Checking Admin Auth');
        await login('admin@metacoastfinancial.com', 'TestPass2026!');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/02_admin_dashboard.png', fullPage: true });
        
        await page.goto(base + '/admin');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/03_admin_users.png', fullPage: true });

        console.log('4. Checking Agent Auth');
        // Clear cookies for fresh session
        await context.clearCookies();
        await login('agent@mcf.local', 'TestPass2026!');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/04_agent_dashboard.png', fullPage: true });
        
        await page.goto(base + '/clients/new');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/05_agent_add_client.png', fullPage: true });

        await page.goto(base + '/commissions');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/06_agent_commissions.png', fullPage: true });

        await page.goto(base + '/leaderboards');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/07_agent_leaderboards.png', fullPage: true });

        console.log('5. Checking Recruiter Auth');
        await context.clearCookies();
        await login('recruiter@mcf.local', 'TestPass2026!', null);
        await page.waitForTimeout(2000);
        await page.goto(base + '/recruiting');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'proof_assets/08_recruiting_workspace.png', fullPage: true });

        console.log('Generating Final PDF Proof');
        let html = `<html><head><style>body{font-family:sans-serif; text-align:center;} img {max-width:100%; border:1px solid #ccc; margin-bottom: 20px;} h2 {margin-top: 50px;}</style></head><body>`;
        html += `<h1>Production V1 Live Smoke Proof</h1>`;
        html += `<h3>Target URL: ${base}</h3>`;
        html += `<h3>Favicon Check: HTTP ${faviconStatus}</h3>`;
        const imgs = ['01_auth_redirected.png', '02_admin_dashboard.png', '03_admin_users.png', '04_agent_dashboard.png', '05_agent_add_client.png', '06_agent_commissions.png', '07_agent_leaderboards.png', '08_recruiting_workspace.png'];
        for(const img of imgs) {
            if(fs.existsSync(`proof_assets/${img}`)) {
                html += `<h2>${img}</h2><img src="file://${path.resolve('proof_assets', img)}" />`;
            }
        }
        html += `</body></html>`;

        await page.setContent(html);
        await page.pdf({
            path: 'PROD_V1_Live_Smoke_Proof.pdf',
            format: 'A4',
            margin: { top: '20px', bottom: '20px', left: '20px', right: '20px' }
        });
        console.log('DONE');
    } catch (e) {
        console.error('Test Failed:', e);
    } finally {
        await browser.close();
    }
})();
