import { chromium } from 'playwright';
(async () => {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on('response', async res => {
        if (res.url().includes('/api/auth/login')) {
            console.log("Login status:", res.status());
            console.log("Login body:", await res.text());
        }
    });
    const managerEmail = "7320f89a-6540-4e1b-8452-587ca8968798@metacoast.com";
    await page.goto("http://localhost:3001/login");
    await page.fill('input[type="email"]', managerEmail);
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(4000);
    await browser.close();
})();
