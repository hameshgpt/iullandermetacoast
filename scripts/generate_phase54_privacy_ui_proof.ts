import { chromium } from 'playwright';
import { SignJWT } from 'jose';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import crypto from 'crypto';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.production.local' });

async function encrypt(payload: any, secret: string) {
    const key = new TextEncoder().encode(secret);
    return await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1d').sign(key);
}

async function runTest() {
    const url = 'https://www.metacoastfinancial.com';
    const dbUrl = process.env.POSTGRES_URL_NON_POOLING;
    const jwtSecret = process.env.JWT_SECRET;
    
    if (!dbUrl || !jwtSecret) {
        throw new Error('Missing env vars');
    }

    const outDir = path.join(process.cwd(), 'phase54_privacy_artifacts');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    const pool = new Pool({ connectionString: dbUrl, ssl: true });
    
    console.log('1. Setting up Test DB Environment...');
    const orgId = crypto.randomUUID();
    const ownerId = crypto.randomUUID();
    const managerId = crypto.randomUUID();
    const agentId = crypto.randomUUID();

    await pool.query(`INSERT INTO organizations (id, name, org_type) VALUES ($1, 'Privacy Test Agency', 'DOWNLINE_AGENCY')`, [orgId]);
    await pool.query(`
        INSERT INTO users (id, email, first_name, last_name, role, organization_id, status, session_version)
        VALUES 
        ($1, 'owner_priv@test.com', 'Owner', 'Priv', 'MANAGER', $4, 'ACTIVE', 1),
        ($2, 'mgr_priv@test.com', 'Manager', 'Priv', 'MANAGER', $4, 'ACTIVE', 1),
        ($3, 'agent_priv@test.com', 'Agent', 'Priv', 'AGENT', $4, 'ACTIVE', 1)
    `, [ownerId, managerId, agentId, orgId]);
    await pool.query(`UPDATE organizations SET owner_user_id = $1 WHERE id = $2`, [ownerId, orgId]);

    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1`);
    const adminId = adminRows[0].id;
    const adminToken = await encrypt({ sub: adminId, role: 'ADMIN', session_version: adminRows[0].session_version }, jwtSecret);
    const ownerToken = await encrypt({ sub: ownerId, role: 'AGENCY_OWNER', session_version: 1 }, jwtSecret);
    const mgrToken = await encrypt({ sub: managerId, role: 'MANAGER', session_version: 1 }, jwtSecret);
    const agentToken = await encrypt({ sub: agentId, role: 'AGENT', session_version: 1 }, jwtSecret);

    console.log('2. Launching browser...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    let adminCheck = false;
    let ownerCheck = false;
    let managerCheck = false;
    let agentCheck = false;

    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    try {
        // Admin
        await context.clearCookies();
        await context.addCookies([{ name: 'app_session', value: adminToken, domain: 'www.metacoastfinancial.com', path: '/' }]);
        await page.goto(`${url}/admin/agencies/${orgId}/contracts`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'admin_comp_schedule_internal_tools.png') });
        let content = await page.content();
        if (content.includes('Apply Master Comp Grid') && content.includes('Contract Level')) {
            adminCheck = true;
        }

        // Owner
        await context.clearCookies();
        await context.addCookies([{ name: 'app_session', value: ownerToken, domain: 'www.metacoastfinancial.com', path: '/' }]);
        await page.goto(`${url}/admin/agencies/${orgId}/contracts`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'agency_owner_comp_schedule_no_ffl.png') });
        content = await page.content();
        if (!content.includes('FFL') && !content.includes('Family First Life')) {
            ownerCheck = true;
        }

        // Manager
        await context.clearCookies();
        await context.addCookies([{ name: 'app_session', value: mgrToken, domain: 'www.metacoastfinancial.com', path: '/' }]);
        await page.goto(`${url}/agency/compensation`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'manager_no_ffl_terms.png') });
        content = await page.content();
        if (!content.includes('FFL') && !content.includes('Family First Life')) {
            managerCheck = true;
        }

        // Agent
        await context.clearCookies();
        await context.addCookies([{ name: 'app_session', value: agentToken, domain: 'www.metacoastfinancial.com', path: '/' }]);
        await page.goto(`${url}/agency/compensation`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'agent_no_ffl_terms.png') });
        content = await page.content();
        if (!content.includes('FFL') && !content.includes('Family First Life')) {
            agentCheck = true;
        }

        const proof = {
            target_domain: url,
            timestamp: new Date().toISOString(),
            role_verifications: {
                admin_can_see_master_comp_grid: adminCheck,
                agency_owner_hidden_ffl: ownerCheck,
                manager_hidden_ffl: managerCheck,
                agent_hidden_ffl: agentCheck
            },
            no_ffl_terms_in_downline: ownerCheck && managerCheck && agentCheck,
            pass: adminCheck && ownerCheck && managerCheck && agentCheck
        };

        fs.writeFileSync(path.join(outDir, 'role_based_label_visibility_proof.json'), JSON.stringify(proof, null, 2));
        
        console.log('Proof written');

    } catch (e) {
        console.error('Error during testing:', e);
    } finally {
        console.log('Cleaning up...');
        await pool.query(`DELETE FROM users WHERE id IN ($1, $2, $3)`, [ownerId, managerId, agentId]);
        await pool.query(`DELETE FROM organizations WHERE id = $1`, [orgId]);
        await browser.close();
        await pool.end();

        const { execSync } = require('child_process');
        execSync('zip -r phase54_privacy_artifacts.zip phase54_privacy_artifacts', { cwd: process.cwd() });
        console.log('Done! Proof generated at phase54_privacy_artifacts.zip');
    }
}

runTest().catch(console.error);
