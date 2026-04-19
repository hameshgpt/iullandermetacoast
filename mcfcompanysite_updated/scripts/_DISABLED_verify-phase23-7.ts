import { chromium, Page } from 'playwright';
import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

const BASE = 'http://localhost:3001';
const DB_URL = process.env.POSTGRES_URL || '';
const SCREENSHOTS_DIR = path.join(__dirname, '..', 'go-live-screenshots');

async function ss(page: Page, name: string): Promise<string> {
    const file = `${name}.png`;
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, file), fullPage: true });
    return file;
}

async function login(page: Page, email: string, password: string) {
    await page.goto(`${BASE}/auth`, { waitUntil: 'load', timeout: 45000 });
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(url => url.pathname.includes('/dashboard') || url.pathname.includes('/recruiting'), { timeout: 45000 });
}

async function main() {
    if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const pool = new Pool({ connectionString: DB_URL, ssl: DB_URL.includes('neon') ? { rejectUnauthorized: false } : false });
    const browser = await chromium.launch({ headless: true });

    try {
        const adminRow = await pool.query(`SELECT id, email FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE' LIMIT 1`);
        const agentRow = await pool.query(`SELECT id, email FROM users WHERE role = 'AGENT' AND status = 'ACTIVE' LIMIT 1`);
        
        if (!adminRow.rows[0] || !agentRow.rows[0]) throw new Error('Missing users');

        const adminEmail = adminRow.rows[0].email;
        const agentEmail = agentRow.rows[0].email;
        const adminId = adminRow.rows[0].id;
        const agentId = agentRow.rows[0].id;

        const bcryptjs = require('bcryptjs');
        const testPw = 'GoLive2026!';
        const hash = await bcryptjs.hash(testPw, 10);
        await pool.query(`UPDATE users SET password_hash = $1 WHERE id IN ($2, $3)`, [hash, adminId, agentId]);

        console.log("Admin email: " + adminEmail);
        console.log("Agent email: " + agentEmail);

        const page = await browser.newPage();
        
        // 1. ADMIN UI
        console.log('Logging in as Admin...');
        await login(page, adminEmail, testPw);
        
        // Ensure some sources exist
        await pool.query(`INSERT INTO lead_sources (name, is_active, sort_order) VALUES ('Phase 23 Proof Ads', true, 1) ON CONFLICT DO NOTHING;`);

        console.log('Navigating to Admin Lead Sources...');
        await page.goto(`${BASE}/admin/lead-sources`, { waitUntil: 'load', timeout: 15000 });
        await page.waitForTimeout(3000);
        await ss(page, 'phase23_7_admin_lead_sources');
        console.log('✅ Captured Admin Lead Sources UI');

        // 2. AGENT DROPDOWN UI
        console.log('Logging in as Agent...');
        const page2 = await browser.newPage();
        await login(page2, agentEmail, testPw);

        console.log('Navigating to Deal Entry Form...');
        await page2.goto(`${BASE}/clients/new`, { waitUntil: 'load', timeout: 15000 });
        await page2.waitForTimeout(3000);
        
        // Click dropdown to expand it
        await page2.locator('select[name="lead_source_id"]').click();
        await page2.waitForTimeout(500);

        await ss(page2, 'phase23_7_agent_dropdown');
        console.log('✅ Captured Agent Dropdown UI');

    } catch (e) {
        console.error(e);
    } finally {
        await browser.close();
        await pool.end();
    }
}
main();
