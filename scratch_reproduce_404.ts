import { chromium } from 'playwright';
import { neon } from '@neondatabase/serverless';
import 'dotenv/config';

async function run() {
    const browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();

    page.on('console', msg => {
        if (msg.type() === 'error') {
            console.log(`[CONSOLE ERROR] ${msg.text()}`);
        }
    });

    page.on('response', response => {
        if (response.status() === 404) {
            console.log(`[NETWORK 404] ${response.url()}`);
        }
    });

    await page.goto('http://localhost:3004/login');
    await page.fill('input[name="email"]', 'ops@test.com');
    await page.fill('input[name="password"]', 'TestPass2026!');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(3000);
    
    const sql = neon(process.env.DATABASE_URL!);
    const orgRes = await sql`SELECT id FROM organizations LIMIT 1`;
    
    await page.goto(`http://localhost:3004/admin/agencies/${orgRes[0].id}`);
    await page.waitForTimeout(3000);

    await browser.close();
}

run();
