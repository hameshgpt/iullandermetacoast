const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.text()));
  page.on('pageerror', error => console.log('BROWSER ERROR:', error.message));
  page.on('requestfailed', request => console.log('FAILED REQUEST:', request.url(), request.failure().errorText));
  page.on('response', response => console.log('RESPONSE:', response.status(), response.url()));

  try {
    await page.goto('https://metacoastfinancial.com/auth');
    await page.fill('input[type="email"]', 'admin@metacoastfinancial.com');
    await page.fill('input[type="password"]', 'TestPass2026!');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(5000);
  } catch (err) {
    console.error('Playwright Script Error:', err);
  } finally {
    await browser.close();
  }
})();
