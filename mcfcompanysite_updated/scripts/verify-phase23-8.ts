import { chromium, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

const BASE = 'http://localhost:3001';
const SCREENSHOTS_DIR = path.join(__dirname, '..', 'go-live-screenshots');
const testPw = 'GoLive2026!';

async function ss(page: Page, name: string): Promise<string> {
    const file = `${name}.png`;
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, file) }); // not full page, just viewport
    return file;
}

async function main() {
    if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    // Use an existing agent from DB (agent@mcf.local usually exists, if not, we rely on UI state)
    const agentEmail = 'agent@mcf.local';
    
    const browser = await chromium.launch({ headless: true });

    try {
        console.log('--- PHASE 23.8 VERIFICATION ---');
        
        // 1. UNAUTHENTICATED DESKTOP
        console.log('Testing Unauthenticated Desktop...');
        const page1 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        await page1.goto(BASE, { waitUntil: 'load', timeout: 30000 });
        await page1.waitForTimeout(2000);
        
        await ss(page1, 'phase23_8_desktop_unauth');
        
        // Test routing
        const btnText = await page1.textContent('text=Agent Login');
        if (!btnText) throw new Error("Agent Login button not found on desktop header");
        
        await page1.click('text=Agent Login', { delay: 100 });
        await page1.waitForURL('**/auth', { timeout: 10000 });
        console.log('✅ Unauth Desktop Routes to /auth');
        await page1.close();

        // 2. UNAUTHENTICATED MOBILE
        console.log('Testing Unauthenticated Mobile...');
        const pageMobile = await browser.newPage({ 
            viewport: { width: 414, height: 896 },
            userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15'
        });
        await pageMobile.goto(BASE, { waitUntil: 'load', timeout: 30000 });
        await pageMobile.waitForTimeout(2000);
        
        // Mobile button is icon only usually, but let's take a screenshot
        await ss(pageMobile, 'phase23_8_mobile_unauth');
        
        // The mobile target is an <a> tag linking to /auth within xl:hidden div.
        // We'll click the first link pointing to /auth that is NOT the footer (which is text).
        // Since mobile is small, the top header link is the first one.
        await pageMobile.click('a[href="/auth"] >> visible=true', { delay: 100 });
        await pageMobile.waitForURL('**/auth', { timeout: 10000 });
        console.log('✅ Unauth Mobile Routes to /auth');
        
        // 3. AUTHENTICATED DESKTOP
        console.log('Testing Authenticated State...');
        // First login through auth page
        await pageMobile.fill('input[name="email"]', agentEmail);
        await pageMobile.fill('input[name="password"]', testPw);
        await pageMobile.click('button[type="submit"]');
        await pageMobile.waitForURL('**/dashboard', { timeout: 15000 });
        
        // Now go back to home page
        await pageMobile.goto(BASE, { waitUntil: 'load', timeout: 30000 });
        await pageMobile.waitForTimeout(2000);
        
        const dashboardBtnCount = await pageMobile.locator('a[href="/dashboard"]').count();
        if (dashboardBtnCount === 0) throw new Error("Dashboard button not found on header after login");
        await ss(pageMobile, 'phase23_8_mobile_auth');
        console.log('✅ Session Aware: Button swapped to Dashboard');

        await pageMobile.click('a[href="/dashboard"]', { delay: 100 });
        await pageMobile.waitForURL('**/dashboard', { timeout: 10000 });
        console.log('✅ Auth State Routes to /dashboard');
        
        console.log('ALL VERIFICATIONS PASSED.');

    } catch (e) {
        console.error(e);
        process.exit(1);
    } finally {
        await browser.close();
    }
}
main();
