import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://localhost:3001';

async function takeScreenshot(browser, role, username, password, flow) {
    console.log(`Gathering screens for ${role}...`);
    const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
    const page = await context.newPage();
    try {
        await page.goto(`${BASE_URL}/auth`);
        await page.fill('input[name="email"]', username);
        await page.fill('input[name="password"]', password);
        await page.click('button[type="submit"]');
        await page.waitForTimeout(3500); // core data payload wait
        await flow(page);
    } catch (e) {
        console.error(`Error in ${role}:`, e);
    } finally {
        await page.close();
        await context.close();
    }
}

async function runScreenshots() {
    if (!fs.existsSync('audit-screenshots')) fs.mkdirSync('audit-screenshots');
    const browser = await chromium.launch({ headless: true });

    // Admin Dashboard
    await takeScreenshot(browser, 'admin', 'admin@mcf.local', 'password123', async (page) => {
        await page.screenshot({ path: 'audit-screenshots/1-admin-dashboard.png', fullPage: true });
    });

    // Manager Dashboard
    await takeScreenshot(browser, 'manager', 'manager@mcf.local', 'password123', async (page) => {
        await page.screenshot({ path: 'audit-screenshots/2-manager-dashboard.png', fullPage: true });
    });

    // Agent Flows
    await takeScreenshot(browser, 'agent', 'agent@mcf.local', 'password123', async (page) => {
        await page.screenshot({ path: 'audit-screenshots/3-agent-dashboard.png', fullPage: true });
        
        await page.click('text=Clients');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'audit-screenshots/4-clients-list.png', fullPage: true });

        // Go to first client if available
        const firstClient = await page.$('table tbody tr');
        if (firstClient) {
            await firstClient.click();
            await page.waitForTimeout(2000);
            await page.screenshot({ path: 'audit-screenshots/5-client-detail.png', fullPage: true });
            
            // Go to create application
            const createAppBtn = await page.$('text=Create Application');
            if (createAppBtn) {
                await createAppBtn.click();
                await page.waitForTimeout(2000);
                await page.screenshot({ path: 'audit-screenshots/6-create-application.png', fullPage: true });
            }
        }
    });

    // Ops Dashboard
    await takeScreenshot(browser, 'ops', 'ops@mcf.local', 'password123', async (page) => {
        await page.screenshot({ path: 'audit-screenshots/7-ops-dashboard.png', fullPage: true });
        
        const importsBtn = await page.$('text=Carrier Imports');
        if (importsBtn) {
            await importsBtn.click();
            await page.waitForTimeout(2000);
            await page.screenshot({ path: 'audit-screenshots/8-carrier-imports.png', fullPage: true });
        }
    });

    // Recruiter Dashboard
    await takeScreenshot(browser, 'recruiter', 'recruiter@mcf.local', 'password123', async (page) => {
        await page.screenshot({ path: 'audit-screenshots/9-recruiter-dashboard.png', fullPage: true });
    });

    await browser.close();
    console.log('Screenshots Complete.');
}

runScreenshots().catch(console.error);
