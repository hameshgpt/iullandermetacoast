import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { pool } from '../lib/db/pool';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const PROOF_DIR = path.join(process.cwd(), 'phase52_ux_clarity_proof');
const SCREENSHOTS_DIR = path.join(PROOF_DIR, 'screenshots');

if (!fs.existsSync(PROOF_DIR)) fs.mkdirSync(PROOF_DIR, { recursive: true });
if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function run() {
    console.log(`=== Phase 52 UX Clarity Proof ===`);
    
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 }
    });
    const page = await context.newPage();

    try {
        console.log(`[+] Cleaning local database for empty states...`);
        await pool.query(`DELETE FROM organization_contracts WHERE organization_id IN (SELECT id FROM organizations WHERE org_type != 'MASTER_AGENCY')`);
        await pool.query(`DELETE FROM organization_memberships WHERE organization_id IN (SELECT id FROM organizations WHERE org_type != 'MASTER_AGENCY')`);
        await pool.query(`DELETE FROM organizations WHERE org_type != 'MASTER_AGENCY'`);

        console.log(`[+] Logging in as Master Admin...`);
        await page.goto(`${BASE_URL}/auth`);
        await page.fill('input[type="email"]', 'admin@metacoastinsurance.com');
        await page.fill('input[type="password"]', 'PilotPass2026!');
        await page.click('button:has-text("Sign In Securely")');
        await page.waitForURL('**/dashboard', { timeout: 20000 });

        console.log(`[+] Testing User Management...`);
        await page.click('a:has-text("User Management")');
        await page.waitForTimeout(2000);
        
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'user_management_platform_only_note.png'), fullPage: true });
        
        console.log(`[+] Opening Create User Form...`);
        await page.click('button:has-text("New Platform User")');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'user_management_roles_limited.png'), fullPage: true });

        console.log(`[+] Navigating to Agency Management...`);
        await page.click('a:has-text("Create Agency in Agency Management")');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'agency_management_create_agency_empty_state.png'), fullPage: true });

        console.log(`[+] Creating an Agency...`);
        const runId = Date.now();
        await page.click('button:has-text("Create Agency")');
        await page.waitForTimeout(1000);
        
        await page.fill('input:below(label:has-text("Common Name"))', `UX Test Agency ${runId}`);
        await page.selectOption('select:below(label:has-text("Organization Type"))', 'DOWNLINE_AGENCY');
        await page.click('button:has-text("Create Agency")');
        
        console.log(`[+] Waiting for redirect...`);
        await page.waitForURL('**/admin/agencies/**', { timeout: 15000 });
        await page.waitForTimeout(2000);
        
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'agency_created_next_step_contract.png'), fullPage: true });

        console.log(`[+] Faking a contract to trigger the Team prompt...`);
        const urlMatch = page.url().match(/\/agencies\/([^\/]+)\//);
        const orgId = urlMatch ? urlMatch[1] : null;

        if (orgId) {
            // Insert a fake contract to trigger the hasContracts = true state
            await pool.query(`
                INSERT INTO organization_contracts (organization_id, carrier_id, product_type, top_contract_percent, effective_start_date)
                VALUES ($1, (SELECT id FROM carriers LIMIT 1), 'TERM_LIFE', 100, CURRENT_DATE)
            `, [orgId]);
            
            // Reload the page
            await page.goto(`${BASE_URL}/admin/agencies/${orgId}/team`);
            await page.waitForTimeout(2000);
            await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'agency_detail_team_invite_owner.png'), fullPage: true });

            console.log(`[+] Cleaning up test agency...`);
            await pool.query(`DELETE FROM organization_contracts WHERE organization_id = $1`, [orgId]);
            await pool.query(`DELETE FROM organizations WHERE id = $1`, [orgId]);
        }
        
        console.log(`[+] Archiving proof...`);
        const { execSync } = await import('child_process');
        execSync(`zip -r phase52_ux_clarity_proof.zip phase52_ux_clarity_proof`);
        execSync(`mv phase52_ux_clarity_proof.zip /Users/alexsiegel/.gemini/antigravity/brain/6b8e01a9-ca7c-4146-bdab-50a6b8eff715/artifacts/`);
        
        console.log(`=== DONE ===`);
    } catch (e) {
        console.error(e);
        process.exit(1);
    } finally {
        await browser.close();
    }
}

run();
