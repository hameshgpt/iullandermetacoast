import { chromium, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

const BASE = 'https://www.metacoastfinancial.com';
const SCREENSHOTS_DIR = path.join(__dirname, '..', 'admin-smoke-screenshots');
const agentEmail = 'admin@mcf.local';
const testPw = 'GoLive2026!';

async function ss(page: Page, name: string): Promise<string> {
    const file = `${name}.png`;
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, file), fullPage: true });
    return file;
}

async function verifyPage(page: Page, urlPath: string, name: string) {
    console.log(`Testing ${urlPath}...`);
    await page.goto(`${BASE}${urlPath}`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.waitForTimeout(1000); // give react a second to settle
    
    // Check for obvious Next.js error overlays or unexpected token <html> crashes
    const bodyText = await page.innerText('body');
    if (bodyText.includes('Unexpected token') || bodyText.includes('is not valid JSON')) {
        throw new Error(`CRITICAL HTML CRASH at ${urlPath}: ` + bodyText.substring(0, 100));
    }
    await ss(page, name);
    console.log(`✅ ${name} loaded successfully (Clean Empty State).`);
}

async function main() {
    if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    try {
        console.log('--- ADMIN SMOKE VALIDATION ---');
        
        // Login as Admin
        await page.goto(`${BASE}/auth`, { waitUntil: 'load' });
        await page.fill('input[name="email"]', agentEmail);
        await page.fill('input[name="password"]', testPw);
        await page.click('button[type="submit"]');
        await page.waitForURL('**/dashboard', { timeout: 15000 });
        console.log('✅ Authenticated.');

        const routes = [
            { path: '/dashboard', name: 'prod_smoke_dashboard' },
            { path: '/clients', name: 'prod_smoke_clients' },
            { path: '/policies', name: 'prod_smoke_policies' },
            { path: '/commissions', name: 'prod_smoke_commissions' },
            { path: '/admin/users', name: 'prod_smoke_users' },
            { path: '/leaderboards', name: 'prod_smoke_leaderboards' },
            { path: '/recruiting', name: 'prod_smoke_recruiting' },
            { path: '/carrier-imports', name: 'prod_smoke_carrier_imports' }
        ];

        for (const route of routes) {
            await verifyPage(page, route.path, route.name);
        }

        console.log('ALL SMOKE VERIFICATIONS PASSED.');
    } catch (e) {
        console.error(e);
        process.exit(1);
    } finally {
        await browser.close();
    }
}
main();
