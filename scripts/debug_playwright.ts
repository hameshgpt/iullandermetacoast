import { chromium } from 'playwright';
import { SignJWT } from 'jose';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });
import { Pool } from 'pg';
import fs from 'fs';

async function run() {
    const url = 'https://www.metacoastfinancial.com';
    const jwtSecret = process.env.JWT_SECRET;
    const dbUrl = process.env.POSTGRES_URL_NON_POOLING;
    const pool = new Pool({ connectionString: dbUrl, ssl: true });
    
    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' AND password_hash IS NOT NULL LIMIT 1`);
    const adminToken = await new SignJWT({ sub: adminRows[0].id, role: 'ADMIN', session_version: adminRows[0].session_version }).setProtectedHeader({ alg: 'HS256' }).sign(new TextEncoder().encode(jwtSecret));
    
    const browser = await chromium.launch();
    const context = await browser.newContext();
    await context.addCookies([{ name: 'app_session', value: adminToken, url }]);
    
    const page = await context.newPage();
    console.log('Navigating to', `${url}/admin/agencies/11111111-1111-1111-1111-111111111111/contracts`);
    await page.goto(`${url}/admin/agencies/11111111-1111-1111-1111-111111111111/contracts`, { timeout: 60000 });
    await page.waitForLoadState('networkidle');
    console.log('Final URL:', page.url());
    fs.writeFileSync('phase53_proof_artifacts/debug_url.txt', page.url());
    await browser.close();
    await pool.end();
}
run().catch(console.error);
