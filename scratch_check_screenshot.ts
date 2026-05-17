import * as dotenv from 'dotenv';
import fs from 'fs';
import { chromium } from 'playwright';
import { Pool } from 'pg';
import { SignJWT } from 'jose';

dotenv.config({ path: '.env.production.local' });

async function run() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL_NON_POOLING, ssl: true });
    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1`);
    const jwtSecret = process.env.JWT_SECRET;
    const adminToken = await new SignJWT({ sub: adminRows[0].id, role: 'ADMIN', session_version: adminRows[0].session_version }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(new TextEncoder().encode(jwtSecret));

    const browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();
    
    page.on('console', msg => console.log('BROWSER CONSOLE:', msg.text()));
    page.on('pageerror', err => console.log('BROWSER PAGE ERROR:', err.message));

    await context.addCookies([{ name: 'app_session', value: adminToken, domain: 'localhost', path: '/' }]);
    await page.goto('http://localhost:3000/admin/internal-team');
    await page.waitForTimeout(3000);
    
    const content = await page.content();
    console.log("Has Add Internal User button:", content.includes('Add Internal User'));
    
    await browser.close();
    await pool.end();
}
run();
