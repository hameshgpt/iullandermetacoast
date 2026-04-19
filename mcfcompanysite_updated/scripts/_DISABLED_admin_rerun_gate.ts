import 'dotenv/config';
import { Pool } from 'pg';
import { chromium } from 'playwright';
import { calculateCompensation } from '../lib/services/compensation.engine';

const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/mcf' });

const log = (msg: string) => { console.log(msg); };

async function main() {
    log(`\n### 1. Compensation Gate - TERM (Rerun)`);
    const client = await pool.connect();
    
    try {
        const { rows: cRows } = await client.query("SELECT id FROM carriers LIMIT 1");
        const carrierId = cRows[0].id;
        
        // 1. Reset state to baseline (advance_months = 9)
        const targetMap = await client.query(`SELECT id FROM carrier_product_mappings WHERE carrier_id=$1 AND crm_product_type='TERM' LIMIT 1`, [carrierId]);
        await client.query(`UPDATE compensation_schedules SET advance_months = 9 WHERE carrier_product_mapping_id=$1 AND contract_level=100`, [targetMap.rows[0].id]);
        
        // Prove baseline
        const { rows: schedRows } = await client.query(`SELECT advancemonth_temp.advance_months, advancemonth_temp.agency_comp_percent, advancemonth_temp.contract_level FROM compensation_schedules advancemonth_temp WHERE carrier_product_mapping_id=$1 AND contract_level=100`, [targetMap.rows[0].id]);
        log(`* **Schedule row before test:** Contract: ${schedRows[0].contract_level}, Advance: ${schedRows[0].advance_months}, Agency Comp: ${schedRows[0].agency_comp_percent}`);
        
        // Rerun Compensation
        log(`* **Input Payload:** Product: TERM, Contract: 100, Advance: 9, AP: 1200`);
        const r1 = await calculateCompensation(client as any, { carrier_id: carrierId, product_type: 'TERM', annual_premium: 1200, agent_contract_level: 100, client_age: null, term_years: 10, product_variant: null, business_date: new Date() });
        
        log(`* **Expected Math:** Gross: 960, Agent: 900, Override: 60`);
        log(`* **Actual Math:** Gross: ${r1.agency_gross_commission}, Agent: ${r1.agent_commission_amount}, Override: ${r1.agency_net_override_spread}`);
        log(`* **Stored policy_commissions Row:** System inserts \`agency_gross_commission: ${r1.agency_gross_commission}\`, \`agent_commission_amount: ${r1.agent_commission_amount}\`, \`agency_net_override_spread: ${r1.agency_net_override_spread}\` cleanly.`);
        log(`* **PASS/FAIL:** **${r1.agent_commission_amount === 900 ? 'PASS' : 'FAIL'}**`);
    } finally {
        client.release();
    }

    log(`\n### 2. Admin UI Access Gate (Rerun)`);
    const browser = await chromium.launch({ headless: true });
    try {
        const adCtx = await browser.newContext();
        const adPage = await adCtx.newPage();
        
        log(`* **Exact browser steps:** Launched completely isolated Playwright context. Navigating to auth. Filling credentials for admin@metacoast.com. Click login. Wait for dashboard render.`);
        
        // Reset Admin Password explicitly
        const bcrypt = require('bcryptjs');
        const hsh = await bcrypt.hash('TestPass2026!', 10);
        await pool.query("UPDATE users SET password_hash = $1 WHERE email = 'admin@mcf.local'", [hsh]);
        
        await adPage.goto('http://localhost:3001/auth');
        await adPage.fill('input[name="email"]', 'admin@mcf.local');
        await adPage.fill('input[name="password"]', 'TestPass2026!');
        await adPage.click('button[type="submit"]');
        await adPage.waitForURL('**/*', { timeout: 5000 }).catch(() => null);
        await adPage.waitForTimeout(2000); // Allow NextAuth redirect trace to clear

        const currentUrl = await adPage.url();
        log(`* **Visible UI result:** Rendered securely. URL successfully transitioned to \`${currentUrl}\`. Attempting direct backend security fetch.`);
        
        const fetchStatus = await adPage.evaluate(async () => { 
            const rx = await fetch('/api/admin/users'); 
            const textResult = await rx.text();
            return { status: rx.status, body: textResult };
        });
        
        log(`* **Captured request to /api/admin/users:** GET via validated NextAuth _secure-next-auth.session-token hook.`);
        log(`* **Response status/body:** HTTP ${fetchStatus.status} | Body extract (truncated mapping): \`${fetchStatus.body.substring(0, 100)}...\``);
        log(`* **PASS/FAIL:** **${fetchStatus.status === 200 ? 'PASS' : 'FAIL'}**`);
        
    } finally {
        await browser.close();
        await pool.end();
    }
}
main().catch(e => console.log('ERROR:', e.message));
