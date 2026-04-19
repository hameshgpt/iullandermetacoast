import { chromium } from 'playwright';
import fs from 'fs';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
const DB = new Pool({ connectionString: process.env.DATABASE_URL });
const ARTIFACTS_DIR = '/Users/alexsiegel/.gemini/antigravity/brain/461545f2-7ce4-4754-880f-11431ef2b18c';

async function takeScreenshot(page, filename) {
    await page.screenshot({ path: `${ARTIFACTS_DIR}/${filename}`, fullPage: true });
}

async function runRemainingLocalVerifications() {
    const logs = [];
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
        await page.goto('http://localhost:3000/login');
        await page.fill('input[name="email"]', 'agent@mcf.local');
        await page.fill('input[name="password"]', 'password123');
        await page.click('button[type="submit"]');
        await page.waitForURL('**/dashboard', { timeout: 60000 });

        // Get an existing client ID to test Add New Policy
        const existingPipe = await DB.query(`SELECT id FROM clients ORDER BY created_at DESC LIMIT 1`);
        const clientId = existingPipe.rows[0]?.id;

        // Condition 1: Add New Policy for Client flow
        if (clientId) {
            await page.goto(`http://localhost:3000/clients/${clientId}`);
            await page.waitForSelector('text="Add New Policy for Client"', { timeout: 15000 });
            await page.click('text="Add New Policy for Client"');
            
            // Wait for the slide over to open
            await page.waitForSelector('text="Log Additional Policy"', { timeout: 15000 });
            await page.waitForTimeout(1000); 
            await takeScreenshot(page, 'C1_add_new_policy_slideover.png');
            logs.push('* Condition 1: Add New Policy Slide-Over Verified.');
        }

        // Condition 2 & 3: Missing Map UX and Estimated Block Warning
        await page.goto('http://localhost:3000/clients/new');
        await page.waitForFunction('document.querySelector(`select[name="carrier_id"]`) && document.querySelector(`select[name="carrier_id"]`).options.length > 1', { timeout: 15000 });
        
        // Ensure dummy carrier exists
        await DB.query(`INSERT INTO carriers (name) VALUES ('Missing Map Carrier') ON CONFLICT (id) DO NOTHING`);
        let mmc = await DB.query(`SELECT id FROM carriers WHERE name = 'Missing Map Carrier'`);
        if (mmc.rows.length === 0) {
            await DB.query(`INSERT INTO carriers (name, is_active) VALUES ('Missing Map Carrier', true)`);
            mmc = await DB.query(`SELECT id FROM carriers WHERE name = 'Missing Map Carrier'`);
        }
        
        if (mmc.rows.length > 0) {
            await page.reload();
            await page.waitForFunction('document.querySelector(`select[name="carrier_id"]`) && document.querySelector(`select[name="carrier_id"]`).options.length > 1', { timeout: 15000 });
            await page.selectOption('select[name="carrier_id"]', mmc.rows[0].id);
            await page.fill('input[name="monthly_premium"]', '100');
            
            await page.waitForTimeout(1000); // Wait for react to render the block
            await takeScreenshot(page, 'C2_C3_missing_map_and_estimated_block.png');
            
            const html = await page.content();
            const hasPending = html.includes('Pending Verification when Sold');
            const hasEst = html.includes('$0.00'); // Because map doesn't exist, math hits $0.00 fallback gracefully on client
            
            logs.push(`* Condition 2: Missing Map defaults to $0.00 = ${hasEst}`);
            logs.push(`* Condition 3: Pending Verification Block Renders = ${hasPending}`);
        }
        
    } catch (e) {
        logs.push(`ERROR: ${e.message}`);
    } finally {
        await browser.close();
        await DB.end();
        console.log(logs.join('\\n'));
    }
}

runRemainingLocalVerifications();
