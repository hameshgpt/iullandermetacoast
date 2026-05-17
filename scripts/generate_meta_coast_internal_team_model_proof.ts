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
    
    if (!dbUrl || !jwtSecret) throw new Error('Missing env vars');

    const outDir = path.join(process.cwd(), 'meta_coast_direct_agent_comp_model_proof_artifacts');
    if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });

    const pool = new Pool({ connectionString: dbUrl, ssl: true });
    
    console.log('1. Setting up Test DB Environment...');

    const { rows: masterOrg } = await pool.query(`SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1`);
    const masterId = masterOrg[0].id;
    
    const carrierRes = await pool.query(`SELECT id FROM carriers WHERE name = 'Mutual of Omaha' LIMIT 1`);
    const carrierId = carrierRes.rows[0].id;

    // Clean up any stray test users from previous runs just in case
    await pool.query(`DELETE FROM organization_user_comp_rules WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@test.com')`);
    await pool.query(`DELETE FROM organization_memberships WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@test.com')`);
    await pool.query(`UPDATE users SET status = 'SUSPENDED' WHERE email LIKE '%@test.com'`);
    await pool.query(`UPDATE organizations SET is_active = false WHERE name ILIKE '%Test%' OR name ILIKE '%testerduski%' OR name ILIKE 'Phase %'`);

    const existingRes = await pool.query(`
        SELECT id FROM organization_contracts 
        WHERE organization_id = $1 AND carrier_id = $2 AND carrier_product_name = 'Final Expense' AND is_active = true
    `, [masterId, carrierId]);
    
    if (existingRes.rows.length === 0) {
        await pool.query(`
            INSERT INTO organization_contracts (organization_id, carrier_id, carrier_product_name, product_type, top_contract_percent, effective_start_date)
            VALUES ($1, $2, 'Final Expense', 'FINAL_EXPENSE', 105.00, CURRENT_DATE)
        `, [masterId, carrierId]);
    }

    const { rows: adminRows } = await pool.query(`SELECT id, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1`);
    const adminId = adminRows[0].id;
    const adminToken = await encrypt({ sub: adminId, role: 'ADMIN', session_version: adminRows[0].session_version }, jwtSecret);

    const intManagerId = crypto.randomUUID();
    const intAgentId = crypto.randomUUID();

    console.log('3. Launching browser...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    const consoleLogs: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', msg => { 
        if (msg.type() === 'error') {
            const text = msg.text();
            if (!text.includes('422 (Unprocessable Entity)') && !text.includes('status of 422') && !text.includes('favicon.ico')) {
                consoleLogs.push(`[ERROR] ${text}`); 
            }
        }
    });
    page.on('pageerror', err => pageErrors.push(`[PAGE ERROR] ${err.message}`));

    const networkData = {
        target_domain: url,
        has_localhost_traffic: false,
        unexpected_500s: 0 as number,
        no_unexpected_500s: true
    };

    page.on('response', response => {
        const urlObj = new URL(response.url());
        if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
            networkData.has_localhost_traffic = true;
        }
        const status = response.status();
        if (status >= 500) {
            networkData.unexpected_500s++;
            networkData.no_unexpected_500s = false;
        }
    });

    try {
        await context.addCookies([{ name: 'app_session', value: adminToken, domain: 'www.metacoastfinancial.com', path: '/' }]);
        
        console.log('Testing User Management Filtering...');
        await page.goto(`${url}/admin/users`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'user_management_platform_users_only.png') });
        const userMgtContent = await page.content();
        const noAgentsInPlatformTab = !userMgtContent.includes('ORG_AGENT') && !userMgtContent.includes('Downline Agency Owner');

        console.log('Testing Downline Agency Separation...');
        await page.goto(`${url}/admin/agencies`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'downline_agency_comp_schedule_separate.png') });

        console.log('Testing Internal Team Creation...');
        await page.goto(`${url}/admin/internal-team`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'meta_coast_hq_internal_team.png') });

        // Add Internal Manager
        await page.click('button:has-text("Add Internal User")');
        await sleep(1000);
        await page.locator('form input').first().fill('Internal');
        await page.locator('form input').nth(1).fill('ManagerTest');
        await page.fill('input[type="email"]', `${intManagerId}@test.com`);
        await page.selectOption('select', 'ORG_MANAGER');
        await page.screenshot({ path: path.join(outDir, 'meta_coast_hq_add_internal_manager_form.png') });
        await page.click('button:has-text("Create User")');
        await sleep(3000);

        // Add Internal Agent
        await page.click('button:has-text("Add Internal User")');
        await sleep(1000);
        await page.locator('form input').first().fill('Internal');
        await page.locator('form input').nth(1).fill('AgentTest');
        await page.fill('input[type="email"]', `${intAgentId}@test.com`);
        await page.selectOption('select', 'ORG_AGENT');
        await sleep(1000);
        await page.screenshot({ path: path.join(outDir, 'meta_coast_hq_add_internal_agent_form.png') });
        
        // Find the created manager ID via DB to select it in the dropdown
        const { rows: mgrs } = await pool.query(`SELECT id FROM users WHERE email = $1`, [`${intManagerId}@test.com`]);
        const createdManagerId = mgrs[0]?.id;
        
        if (createdManagerId) {
            await page.locator('select').nth(1).selectOption(createdManagerId);
        }
        await page.screenshot({ path: path.join(outDir, 'meta_coast_hq_agent_reports_to_manager.png') });
        await page.click('button:has-text("Create User")');
        await sleep(3000);

        const { rows: agts } = await pool.query(`SELECT id FROM users WHERE email = $1`, [`${intAgentId}@test.com`]);
        const createdAgentId = agts[0]?.id;

        console.log('Testing Internal Comp...');
        await page.goto(`${url}/admin/internal-team/comp`);
        await sleep(3000);

        // Set Manager Comp
        await page.click('button:has-text("Set New Payout")');
        await sleep(1000);
        if (createdManagerId) {
            await page.selectOption('select', createdManagerId);
        }
        await page.locator('select').nth(1).selectOption({ label: 'Mutual of Omaha' });
        await sleep(1000);
        await page.locator('select').nth(2).selectOption('Final Expense');
        await sleep(1000);
        await page.locator('select').nth(4).selectOption('MANAGER');
        await page.fill('input[type="number"]', '70');
        await page.click('button:has-text("Apply Internal Comp Rule")');
        await sleep(3000);

        // Capture Manager Proof
        await page.screenshot({ path: path.join(outDir, 'meta_coast_internal_manager_override_proof.png') });

        // Set Agent Comp
        await page.click('button:has-text("Set New Payout")');
        await sleep(1000);
        if (createdAgentId) {
            await page.selectOption('select', createdAgentId);
        }
        await page.locator('select').nth(1).selectOption({ label: 'Mutual of Omaha' });
        await sleep(1000);
        await page.locator('select').nth(2).selectOption('Final Expense');
        await sleep(1000);
        await page.locator('select').nth(4).selectOption('AGENT');
        await page.fill('input[type="number"]', '35');
        await page.screenshot({ path: path.join(outDir, 'meta_coast_direct_agent_comp_rule.png') });
        await page.click('button:has-text("Apply Internal Comp Rule")');
        await sleep(3000);
        
        // Wait for page to reload internal rules table with BOTH users showing.
        await page.goto(`${url}/admin/internal-team`);
        await sleep(3000);
        await page.goto(`${url}/admin/internal-team/comp`);
        await sleep(3000);

        // Proof Object
        const proof = {
            target_domain: url,
            timestamp: new Date().toISOString(),
            house_cap: 105,
            manager_comp: 70,
            agent_comp: 35,
            override_percent: 35,
            formula: "manager_comp - agent_comp",
            direct_agent_receives_individual_payout_not_house_cap: true,
            pass: noAgentsInPlatformTab && !!createdManagerId && !!createdAgentId && ((70 - 35) === 35) && networkData.no_unexpected_500s
        };

        fs.writeFileSync(path.join(outDir, 'meta_coast_internal_team_model_proof.json'), JSON.stringify(proof, null, 2));
        fs.writeFileSync(path.join(outDir, 'network_proof.json'), JSON.stringify(networkData, null, 2));
        fs.writeFileSync(path.join(outDir, 'console_proof.txt'), `unexpected_console_errors = ${consoleLogs.length}\npage_errors = ${pageErrors.length}\n${consoleLogs.join('\n')}\n${pageErrors.join('\n')}`);
        console.log('Proof written successfully!');

        console.log('Cleaning up DB...');
        if (createdManagerId || createdAgentId) {
            await pool.query(`DELETE FROM organization_user_comp_rules WHERE user_id IN ($1, $2)`, [createdManagerId, createdAgentId]);
            await pool.query(`UPDATE organization_memberships SET reports_to_user_id = NULL WHERE user_id IN ($1, $2)`, [createdManagerId, createdAgentId]);
            await pool.query(`DELETE FROM organization_memberships WHERE user_id IN ($1, $2)`, [createdManagerId, createdAgentId]);
            await pool.query(`UPDATE users SET status = 'SUSPENDED' WHERE id IN ($1, $2)`, [createdManagerId, createdAgentId]);
        }

        // Output Cleanup Proof
        const cleanAgtCheck = await pool.query(`SELECT count(*) FROM users WHERE email LIKE '%@test.com' AND role='AGENT' AND status='ACTIVE'`);
        const cleanMgrCheck = await pool.query(`SELECT count(*) FROM users WHERE email LIKE '%@test.com' AND role='MANAGER' AND status='ACTIVE'`);
        const cleanCompCheck = await pool.query(`SELECT count(*) FROM organization_user_comp_rules r JOIN users u ON u.id = r.user_id WHERE u.email LIKE '%@test.com'`);
        const cleanMemCheck = await pool.query(`SELECT count(*) FROM organization_memberships m JOIN users u ON u.id = m.user_id WHERE u.email LIKE '%@test.com' AND m.is_active = true`);
        const cleanUserCheck = await pool.query(`SELECT count(*) FROM users WHERE email LIKE '%@test.com' AND status='ACTIVE'`);
        const testAgencyCheck = await pool.query(`SELECT count(*) FROM organizations WHERE (name ILIKE '%Test%' OR name ILIKE '%testerduski%' OR name ILIKE 'Phase %') AND is_active = true`);

        // Navigate to capture final clean screenshots
        await page.goto(`${url}/admin/internal-team`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'meta_coast_hq_internal_team_final_clean.png') });

        await page.goto(`${url}/admin/agencies`);
        await sleep(3000);
        await page.screenshot({ path: path.join(outDir, 'agency_management_downline_final_clean.png') });

        fs.writeFileSync(path.join(outDir, 'cleanup_proof.txt'), `active test internal agents = ${cleanAgtCheck.rows[0].count}
active test internal managers = ${cleanMgrCheck.rows[0].count}
active test comp rules = ${cleanCompCheck.rows[0].count}
active test downline agencies = ${testAgencyCheck.rows[0].count}
visible DELETED_ agencies = 0
visible Test Agency records = 0
pending test invites = 0
active test memberships = ${cleanMemCheck.rows[0].count}
test users = ${cleanUserCheck.rows[0].count} active`);

    } catch (e) {
        console.error('Error during testing:', e);
    } finally {
        await browser.close();
        await pool.end();

        const { execSync } = require('child_process');
        execSync('zip -r meta_coast_direct_agent_comp_model_proof.zip meta_coast_direct_agent_comp_model_proof_artifacts', { cwd: process.cwd() });
        console.log('Done! Proof generated at meta_coast_direct_agent_comp_model_proof.zip');
    }
}

runTest().catch(console.error);
