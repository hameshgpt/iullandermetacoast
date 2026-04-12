# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: scripts/ops-only/track_admin_payout.spec.ts >> Admin Inline Status Control UI >> Transitions payout states inline directly from the table
- Location: scripts/ops-only/track_admin_payout.spec.ts:6:9

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('table')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for locator('table')

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e3]:
    - generic [ref=e4]:
      - img "Meta Coast Financial" [ref=e5]
      - paragraph [ref=e6]: Meta Coast Financial • Internal Operations
      - heading "System Access" [level=2] [ref=e7]
    - generic [ref=e8]:
      - generic [ref=e9]:
        - generic [ref=e10]:
          - generic [ref=e11]: Email address
          - textbox "name@metacoastfinancial.com" [ref=e12]
        - generic [ref=e13]:
          - generic [ref=e14]: Password
          - textbox "••••••••" [ref=e15]
      - button "Sign In Securely" [ref=e17] [cursor=pointer]
      - generic [ref=e18]:
        - button "Need access assistance? Contact your administrator." [ref=e19] [cursor=pointer]
        - generic [ref=e20]:
          - img [ref=e21]
          - text: Authorized internal system • Activity monitored
  - alert [ref=e24]
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Admin Inline Status Control UI', () => {
  4   |     test.use({ storageState: { cookies: [], origins: [] } });
  5   | 
  6   |     test('Transitions payout states inline directly from the table', async ({ page }) => {
  7   |         // 1. Setup Auth
  8   |         let sid = '';
  9   |         const envSid = process.env.TEST_ADMIN_SESSION_TOKEN;
  10  |         if (envSid) {
  11  |             sid = envSid;
  12  |         } else {
  13  |             const loginRes = await page.request.post('http://localhost:3000/api/auth/callback/credentials', {
  14  |                 form: {
  15  |                     email: 'test_admin@metacoast.local',
  16  |                     password: 'password',
  17  |                     redirect: 'false'
  18  |                 }
  19  |             });
  20  |             const cookies = loginRes.headers()['set-cookie'];
  21  |             if (cookies) {
  22  |                 const match = cookies.match(/next-auth\.session-token=([^;]+)/);
  23  |                 if (match) sid = match[1];
  24  |             }
  25  |         }
  26  | 
  27  |         await page.context().addCookies([{
  28  |             name: 'next-auth.session-token',
  29  |             value: sid,
  30  |             domain: 'localhost',
  31  |             path: '/',
  32  |             httpOnly: true,
  33  |             secure: false,
  34  |             sameSite: 'Lax',
  35  |         }]);
  36  | 
  37  |         // 2. Navigate to Commissions
  38  |         await page.goto('http://localhost:3000/commissions');
  39  |         await page.waitForLoadState('networkidle');
  40  | 
  41  |         // Look for the table
  42  |         const table = page.locator('table');
> 43  |         await expect(table).toBeVisible();
      |                             ^ Error: expect(locator).toBeVisible() failed
  44  | 
  45  |         // 3. Find the first row with PENDING
  46  |         const pendingSelect = page.locator('select').filter({ hasText: 'PENDING' }).first();
  47  |         await expect(pendingSelect).toBeVisible();
  48  |         await pendingSelect.scrollIntoViewIfNeeded();
  49  | 
  50  |         // Snapshot initial state
  51  |         await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_0_initial.png' });
  52  | 
  53  |         // 4. Change PENDING -> POST_DATED
  54  |         await pendingSelect.selectOption('POST_DATED');
  55  |         
  56  |         // Wait for modal
  57  |         const postDatedModal = page.locator('text=Transition to POST_DATED');
  58  |         await expect(postDatedModal).toBeVisible();
  59  |         await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_1_modal_postdated.png' });
  60  |         
  61  |         // Confirm Transition
  62  |         await page.click('button:has-text("Confirm Status Update")');
  63  |         
  64  |         // Wait for success toast
  65  |         await expect(page.locator('text=Commission successfully updated to POST_DATED')).toBeVisible();
  66  |         await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_2_toast_postdated.png' });
  67  | 
  68  |         // Wait for the select to update to POST_DATED
  69  |         const postDatedSelect = page.locator('select').filter({ hasText: 'POST_DATED' }).first();
  70  |         await expect(postDatedSelect).toBeVisible();
  71  | 
  72  |         // 5. Change POST_DATED -> PAID
  73  |         await postDatedSelect.selectOption('PAID');
  74  |         
  75  |         // Wait for modal
  76  |         const paidModal = page.locator('text=Transition to PAID');
  77  |         await expect(paidModal).toBeVisible();
  78  |         await page.screenshot({ path: '/Users/alexsiegel/.gemini/antigravity/brain/9a13a0ea-3fa5-44f0-951e-0051f11b1b44/admin_inline_3_modal_paid.png' });
  79  | 
  80  |         // Fill fields
  81  |         await page.fill('input[type="number"]', '100');
  82  |         await page.fill('input[type="date"]', '2026-05-01');
  83  |         
  84  |         // Confirm Transition
  85  |         await page.click('button:has-text("Confirm Status Update")');
  86  |         
  87  |         // Wait for success toast
  88  |         await expect(page.locator('text=Commission successfully updated to PAID')).toBeVisible();
  89  |         await page.screenshot({ path: 'artifacts/admin_inline_4_toast_paid.png' });
  90  | 
  91  |         // Wait for select to update to PAID
  92  |         const paidSelect = page.locator('select').filter({ hasText: 'PAID' }).first();
  93  |         await expect(paidSelect).toBeVisible();
  94  | 
  95  |         // 6. Change PAID -> CHARGEBACK
  96  |         await paidSelect.selectOption('CHARGEBACK');
  97  | 
  98  |         // Wait for modal
  99  |         const chargebackModal = page.locator('text=Transition to CHARGEBACK');
  100 |         await expect(chargebackModal).toBeVisible();
  101 |         await page.screenshot({ path: 'artifacts/admin_inline_5_modal_chargeback.png' });
  102 | 
  103 |         // Fill reason
  104 |         await page.fill('textarea', 'Client canceled during free look');
  105 |         
  106 |         // Confirm Transition
  107 |         await page.click('button:has-text("Confirm Status Update")');
  108 | 
  109 |         // Wait for success toast
  110 |         await expect(page.locator('text=Commission successfully updated to CHARGEBACK')).toBeVisible();
  111 |         await page.screenshot({ path: 'artifacts/admin_inline_6_toast_chargeback.png' });
  112 | 
  113 |         console.log('[PASS] All Admin Inline Status transitions completed successfully.');
  114 |     });
  115 | });
  116 | 
```