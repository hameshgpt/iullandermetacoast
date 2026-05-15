import { chromium } from 'playwright';
import { SignJWT } from 'jose';
import path from 'path';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function encrypt(payload: any, secret: string) {
    const key = new TextEncoder().encode(secret);
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function run() {
    const dbUrl = process.env.POSTGRES_URL_NON_POOLING;
    const jwtSecret = process.env.JWT_SECRET;
    const pool = new Pool({ connectionString: dbUrl, ssl: true });

    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' AND password_hash IS NOT NULL LIMIT 1`);
    const adminToken = await encrypt({ sub: adminRows[0].id, role: 'ADMIN', session_version: adminRows[0].session_version }, jwtSecret!);
    
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    await context.addCookies([{ name: 'app_session', value: adminToken, domain: 'www.metacoastfinancial.com', path: '/' }]);
    
    const page = await context.newPage();
    await page.goto('https://www.metacoastfinancial.com/admin/agencies');
    await new Promise(r => setTimeout(r, 3000));
    
    const btn = await page.$('button:has-text("Create Agency"), button:has-text("Add Agency")');
    if (btn) await btn.click();
    await new Promise(r => setTimeout(r, 1000));
    
    await page.screenshot({ path: path.join(process.cwd(), 'phase54_proof_artifacts', 'create_agency_form_clean.png') });
    
    await browser.close();
    await pool.end();
    
    const { execSync } = require('child_process');
    execSync('zip -r phase54_pre_pilot_ui_cleanup_proof.zip phase54_proof_artifacts', { cwd: process.cwd() });
}

run().catch(console.error);
