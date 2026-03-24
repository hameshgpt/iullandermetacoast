const { chromium } = require('playwright');
const fs = require('fs');
const dir = '/Users/alexsiegel/.gemini/antigravity/brain/f00caf02-fcc2-49e2-8c82-f432f7db6e89/';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Navigating to login...');
  await page.goto('https://www.metacoastfinancial.com/login', { waitUntil: 'networkidle' });
  
  await page.fill('input[type="email"]', 'agent@metacoastfinancial.com');
  await page.fill('input[type="password"]', 'AgentPass2026!');
  await page.click('button[type="submit"]');

  console.log('Waiting for Dashboard...');
  await page.waitForTimeout(4000);
  await page.waitForSelector('[data-testid="dashboard-heading"]', { state: 'visible', timeout: 15000 }).catch(e=>console.log('Dashboard heading timeout'));
  await page.screenshot({ path: `${dir}PHASE6_Agent_Dashboard.png`, fullPage: true });

  console.log('Navigating to Leaderboard...');
  await page.goto('https://www.metacoastfinancial.com/leaderboards', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${dir}PHASE6_Agent_Leaderboard.png`, fullPage: true });

  console.log('Navigating to Earnings...');
  await page.goto('https://www.metacoastfinancial.com/commissions', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${dir}PHASE6_Agent_Earnings.png`, fullPage: true });

  console.log('Navigating to Sidebar View (Clients)...');
  await page.goto('https://www.metacoastfinancial.com/clients', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${dir}PHASE6_Agent_Sidebar_Proof.png`, fullPage: true });

  await browser.close();
  console.log('Done!');
})();
