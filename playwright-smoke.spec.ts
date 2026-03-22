import { test, expect } from '@playwright/test';

test.describe('Production V1 Auth & Smoke Test', () => {
  const baseURL = 'https://www.metacoastfinancial.com';

  test('Favicon returns 200 OK', async ({ request }) => {
    const response = await request.get(`${baseURL}/favicon.ico`);
    expect(response.ok()).toBeTruthy();
  });

  test('/login redirects to canonical /auth', async ({ page }) => {
    await page.goto(`${baseURL}/login`);
    await page.waitForURL('**/auth');
    expect(page.url()).toContain('/auth');
  });

  test('Agent Login & Dashboard Check', async ({ page }) => {
    await page.goto(`${baseURL}/auth`);
    // Fill credentials matching standard prod seeding
    await page.fill('input[placeholder="Email"]', 'agent@mcf.local'); // Update placeholder if needed
    // The placeholder or exact selectors depend on component. Let's use generic input matching if place holder fails:
    await page.fill('input[type="email"]', 'agent@mcf.local');
    await page.fill('input[type="password"]', 'TestPass2026!');
    await page.click('button:has-text("Sign In"), button[type="submit"]');

    await page.waitForURL('**/dashboard');
    expect(page.url()).toContain('/dashboard');

    // Make sure we have the live wins ticker or sidebar
    await expect(page.locator('text=Commissions Ledger').first().or(page.locator('text=Meta Coast Financial').first())).toBeVisible({ timeout: 10000 });
  });
});
