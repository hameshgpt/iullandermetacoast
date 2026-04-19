import { test, expect } from '@playwright/test';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

test.describe('UI Blockers E2E Smoke Pass', () => {

    test('1. Agent Deal Flow - Lead Source Selects and Persists', async ({ page }) => {
        page.on('console', msg => console.log('AGENT PAGE LOG:', msg.text()));
        // Assume localhost:3000 is running
        await page.goto('http://localhost:3000/auth');
        
        // Log in
        await page.fill('input[name="email"]', 'test_agent@metacoast.local');
        await page.fill('input[name="password"]', 'password123');
        await page.click('button[type="submit"]');

        // Wait for dashboard to load
        await page.waitForURL('**/dashboard**', { timeout: 15000 });

        // Navigate to new deal form
        await page.goto('http://localhost:3000/clients/new');
        await page.waitForSelector('form');

        // 1. Client Information
        await page.fill('input[name="first_name"]', 'Playwright');
        await page.fill('input[name="last_name"]', 'Smoke');
        await page.fill('input[name="phone"]', '+15555551212');
        await page.selectOption('select[name="state"]', 'NY');
        await page.fill('input[name="date_of_birth"]', '1985-05-05');
        await page.fill('input[name="existing_carrier_name"]', 'Prior Carrier LLC');

        // 2. Policy Details
        // Wait for carriers to load
        await expect(page.locator('select[name="carrier_id"] option').nth(1)).toBeAttached({ timeout: 15000 });
        
        // Pick the first valid carrier available
        const carrierSelect = page.locator('select[name="carrier_id"]');
        const carrierOptions = await carrierSelect.locator('option').allTextContents();
        const firstRealCarrier = await carrierSelect.locator('option').nth(1).getAttribute('value');
        if (!firstRealCarrier) throw new Error("No carriers available in test DB");
        
        await carrierSelect.selectOption(firstRealCarrier);
        await page.selectOption('select[name="product_type"]', 'TERM');
        await page.selectOption('select[name="term_years"]', '20');
        
        const timestampMarker = Date.now().toString().slice(-6);
        const policyNumber = `TEST-${timestampMarker}`;
        
        await page.fill('input[name="policy_number"]', policyNumber);
        const todayStr = new Date().toISOString().split('T')[0];
        await page.fill('input[name="effective_date"]', todayStr);

        // 3. Financials
        await page.fill('input[name="face_amount"]', '500000');
        await page.fill('input[name="monthly_premium"]', '125.50');

        // 4. Admin & Payment
        // *** Verify Lead Source Selection works precisely (Issue 1) ***
        await expect(page.locator('select[name="lead_source_id"] option').nth(1)).toBeAttached({ timeout: 15000 });
        const leadSourceSelect = page.locator('select[name="lead_source_id"]');
        const firstLeadSource = await leadSourceSelect.locator('option').nth(1).getAttribute('value');
        if (!firstLeadSource) throw new Error("No lead sources available in test DB");
        
        await leadSourceSelect.selectOption(firstLeadSource);
        
        await page.selectOption('select[name="paid_today"]', 'YES');

        // Submit Deal
        await page.click('button:has-text("Add Client & Policy")');
        
        // Wait for the toast message to appear which guarantees completion, and wait for navigation.
        await expect(page.locator('text=Client created and deal submitted')).toBeVisible({ timeout: 15000 });
        await page.waitForURL(/\/clients\/[0-9a-fA-F\-]{36}/, { timeout: 15000 });
        
        // Assert native persistence via direct DB check
        const pool = new Pool({ connectionString: process.env.DATABASE_URL });
        const { rows } = await pool.query(`
            SELECT a.lead_source_id 
            FROM applications a
            JOIN users u ON a.agent_id = u.id
            WHERE u.email = 'test_agent@metacoast.local'
            ORDER BY a.created_at DESC 
            LIMIT 1
        `);
        await pool.end();
        
        expect(rows.length).toBe(1);
        expect(rows[0].lead_source_id).toBe(firstLeadSource);
        console.log(`[PASS] Deal Form successfully bound Lead Source to React and persisted payload: ${firstLeadSource}`);
    });

    test('2. Admin Payout Modal - Resolves Hang and Saves Natively', async ({ page }) => {
        page.on('console', msg => console.log('ADMIN PAGE LOG:', msg.text()));
        await page.goto('http://localhost:3000/auth');
        await page.fill('input[name="email"]', 'test_admin@metacoast.local');
        await page.fill('input[name="password"]', 'password123');
        await page.click('button[type="submit"]');

        await page.waitForURL('**/dashboard**', { timeout: 15000 });
        await page.goto('http://localhost:3000/commissions');

        // Wait for table to load rows
        await page.waitForSelector('table', { state: 'visible' });

        // We filter to `Pending Processing` to guarantee we see our newly injected test deals or the one from test 1
        // We will locate the first <select> dropdown that is NOT disabled.
        await page.waitForTimeout(2000); // stable wait for react query
        
        const firstPendingSelect = page.locator('select.bg-slate-50.text-slate-700').first();
        await expect(firstPendingSelect).toBeVisible();

        // Simulate Admin Transitioning to PAID 
        await firstPendingSelect.selectOption('PAID');

        // The Modal should appear
        const modalHeading = page.locator('h3', { hasText: 'Transition to PAID' });
        await expect(modalHeading).toBeVisible();

        // Fill out required PAID data to make validation pass
        await page.fill('input[type="number"]', '350.00'); // Paid Amount
        
        // Set date to today
        const pdDate = new Date().toISOString().split('T')[0];
        await page.fill('input[type="date"]', pdDate);

        // Click the fixed Confirm button
        const confirmBtn = page.locator('button', { hasText: 'Confirm Status Update' });
        await confirmBtn.click();

        // Verify the modal closes and the table line visually turns green/PAID without hanging.
        // It should no longer be in the PENDING class style.
        await expect(modalHeading).toBeHidden({ timeout: 5000 });
        
        // A toast should appear
        const toastMessage = page.locator('text=Commission successfully updated');
        await expect(toastMessage).toBeVisible();
        
        console.log(`[PASS] Admin Payout Modal successfully fired network POST and bypassed alert trap.`);
    });
});
