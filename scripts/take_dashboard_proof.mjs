import { chromium } from 'playwright';
import path from 'path';

async function takeDashboardProof() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        viewport: { width: 1440, height: 1080 },
        deviceScaleFactor: 2
    });
    
    // Add cookie to bypass NextAuth for proofing if possible, or login
    // Since NextAuth is used, the easiest way is to log in.
    const page = await context.newPage();
    
    console.log('Navigating to login...');
    await page.goto('http://localhost:3000/login');
    
    console.log('Logging in as agent...');
    await page.fill('input[name="email"]', 'jordan.belfort@metacoastfinancial.com');
    await page.fill('input[name="password"]', 'StandardPass2026!');
    await page.click('button[type="submit"]');
    
    console.log('Waiting for dashboard to load...');
    await page.waitForURL('**/dashboard', { timeout: 15000 });
    
    // Wait for the UI to stabilize
    await page.waitForTimeout(3000);
    
    const screenshotPath = '/Users/alexsiegel/.gemini/antigravity/brain/eeea1dba-9294-4988-b2ff-7523c7440274/artifacts/dashboard_proof.png';
    console.log('Saving screenshot to ' + screenshotPath);
    await page.screenshot({ path: screenshotPath, fullPage: true });

    await browser.close();
    console.log('Proof complete.');
}

takeDashboardProof().catch(console.error);
