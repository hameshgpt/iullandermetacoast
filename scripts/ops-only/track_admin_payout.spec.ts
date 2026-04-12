import { test, expect } from '@playwright/test';

test.describe('Admin Inline Status Control UI', () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test('Transitions payout states inline directly from the table', async ({ page }) => {
        // 1. Setup Auth
        let sid = '';
        const envSid = process.env.TEST_ADMIN_SESSION_TOKEN;
        if (envSid) {
            sid = envSid;
        } else {
            const loginRes = await page.request.post('http://localhost:3000/api/auth/callback/credentials', {
                form: {
                    email: 'test_admin@metacoast.local',
                    password: 'password',
                    redirect: 'false'
                }
            });
            const cookies = loginRes.headers()['set-cookie'];
            if (cookies) {
                const match = cookies.match(/next-auth\.session-token=([^;]+)/);
                if (match) sid = match[1];
            }
        }

        await page.context().addCookies([{
            name: 'next-auth.session-token',
            value: sid,
            domain: 'localhost',
            path: '/',
            httpOnly: true,
            secure: false,
            sameSite: 'Lax',
        }]);

        // 2. Navigate to Commissions
        await page.goto('http://localhost:3000/commissions');
        await page.waitForLoadState('networkidle');

        // Look for the table
        const table = page.locator('table');
        await expect(table).toBeVisible();

        // 3. Find the first row with PENDING
        const pendingSelect = page.locator('select').filter({ hasText: 'PENDING' }).first();
        await expect(pendingSelect).toBeVisible();
        await pendingSelect.scrollIntoViewIfNeeded();

        // Snapshot initial state
        await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_0_initial.png' });

        // 4. Change PENDING -> POST_DATED
        await pendingSelect.selectOption('POST_DATED');
        
        // Wait for modal
        const postDatedModal = page.locator('text=Transition to POST_DATED');
        await expect(postDatedModal).toBeVisible();
        await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_1_modal_postdated.png' });
        
        // Confirm Transition
        await page.click('button:has-text("Confirm Status Update")');
        
        // Wait for success toast
        await expect(page.locator('text=Commission successfully updated to POST_DATED')).toBeVisible();
        await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_2_toast_postdated.png' });

        // Wait for the select to update to POST_DATED
        const postDatedSelect = page.locator('select').filter({ hasText: 'POST_DATED' }).first();
        await expect(postDatedSelect).toBeVisible();

        // 5. Change POST_DATED -> PAID
        await postDatedSelect.selectOption('PAID');
        
        // Wait for modal
        const paidModal = page.locator('text=Transition to PAID');
        await expect(paidModal).toBeVisible();
        await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_3_modal_paid.png' });

        // Fill fields
        await page.fill('input[type="number"]', '100');
        await page.fill('input[type="date"]', '2026-05-01');
        
        // Confirm Transition
        await page.click('button:has-text("Confirm Status Update")');
        
        // Wait for success toast
        await expect(page.locator('text=Commission successfully updated to PAID')).toBeVisible();
        await page.screenshot({ path: 'artifacts/admin_inline_4_toast_paid.png' });

        // Wait for select to update to PAID
        const paidSelect = page.locator('select').filter({ hasText: 'PAID' }).first();
        await expect(paidSelect).toBeVisible();

        // 6. Change PAID -> CHARGEBACK
        await paidSelect.selectOption('CHARGEBACK');

        // Wait for modal
        const chargebackModal = page.locator('text=Transition to CHARGEBACK');
        await expect(chargebackModal).toBeVisible();
        await page.screenshot({ path: 'artifacts/admin_inline_5_modal_chargeback.png' });

        // Fill reason
        await page.fill('textarea', 'Client canceled during free look');
        
        // Confirm Transition
        await page.click('button:has-text("Confirm Status Update")');

        // Wait for success toast
        await expect(page.locator('text=Commission successfully updated to CHARGEBACK')).toBeVisible();
        await page.screenshot({ path: 'artifacts/admin_inline_6_toast_chargeback.png' });

        console.log('[PASS] All Admin Inline Status transitions completed successfully.');
    });
});
