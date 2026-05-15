import { chromium, request } from '@playwright/test';
import { pool } from './lib/db/pool';

const BASE_URL = 'https://mcfcompanysite-2c2ystzjh-meta-coasts-projects.vercel.app';
const CRON_SECRET = process.env.CRON_SECRET || 'secret';

async function getAuthContext(role: string) {
    const res = await pool.query(`SELECT email FROM users WHERE role = $1 LIMIT 1`, [role]);
    if (!res.rows.length) throw new Error(`No user found for role ${role}`);
    const email = res.rows[0].email;

    const browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto(`${BASE_URL}/auth`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'password'); // Assume dev password
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE_URL}/dashboard`);

    const cookies = await context.cookies();
    await browser.close();

    // Create an API context with the extracted cookies
    const apiContext = await request.newContext({
        baseURL: BASE_URL,
        extraHTTPHeaders: {
            'Cookie': cookies.map(c => `${c.name}=${c.value}`).join('; ')
        }
    });

    return { apiContext, email };
}

async function verify() {
    console.log("=== PHASE 41 API REAL-ENVIRONMENT VALIDATION ===");

    try {
        console.log("\n--- Sub-Agent 1: Cron Pipeline Validation ---");
        const cronCtx = await request.newContext({ baseURL: BASE_URL });
        const invalidCron = await cronCtx.get('/api/cron/snapshots', { headers: { Authorization: 'Bearer bad' } });
        console.log(`[Cron] Invalid Secret: ${invalidCron.status()} (Expected 401)`);
        
        // This will only work if CRON_SECRET is set correctly in Vercel. 
        // We will skip testing valid cron directly via URL if we don't have the Vercel secret, but we can test manual gen.
        
        console.log("\n--- Authenticating Roles ---");
        const adminAuth = await getAuthContext('ADMIN');
        console.log(`[Auth] Logged in ADMIN: ${adminAuth.email}`);

        const agencyAuth = await getAuthContext('AGENCY');
        console.log(`[Auth] Logged in AGENCY: ${agencyAuth.email}`);

        // Try Manual Generation
        const manualGen = await adminAuth.apiContext.post('/api/book/generate');
        console.log(`[Gen] Manual Generation status: ${manualGen.status()}`);

        console.log("\n--- Sub-Agent 3: RBAC API Boundaries ---");
        // Agency tries to fetch global alerts
        const globalAlerts = await agencyAuth.apiContext.get('/api/book/alerts?scope=GLOBAL');
        const globalRes = await globalAlerts.json();
        console.log(`[RBAC] Agency fetched GLOBAL alerts. Authorized: ${!globalRes.error}, Count: ${globalRes.length || 0}`);

        // Admin fetches global alerts
        const adminAlertsReq = await adminAuth.apiContext.get('/api/book/alerts?scope=GLOBAL');
        const adminAlerts = await adminAlertsReq.json();
        console.log(`[RBAC] Admin fetched GLOBAL alerts. Count: ${adminAlerts.length}`);

        console.log("\n--- Sub-Agent 5: Rule Tuning ---");
        const rulesReq = await adminAuth.apiContext.get('/api/book/alerts/rules');
        const rules = await rulesReq.json();
        if (rules.length > 0) {
            const ruleToTest = rules[0];
            const agencyPatch = await agencyAuth.apiContext.patch(`/api/book/alerts/rules/${ruleToTest.id}`, { data: { is_enabled: false }});
            console.log(`[Tuning] Agency PATCH status: ${agencyPatch.status()} (Expected 403/401)`);

            const adminPatch = await adminAuth.apiContext.patch(`/api/book/alerts/rules/${ruleToTest.id}`, { data: { is_enabled: false }});
            console.log(`[Tuning] Admin PATCH status: ${adminPatch.status()}`);
            // Restore rule
            await adminAuth.apiContext.patch(`/api/book/alerts/rules/${ruleToTest.id}`, { data: { is_enabled: true }});
        }

        console.log("\n--- Sub-Agent 6: Watchlists & Notes ---");
        // Agency adds entity to watchlist
        const watchRes = await agencyAuth.apiContext.post('/api/book/watchlist', {
            data: { entity_type: 'CARRIER', entity_id: '11111111-1111-1111-1111-111111111111' } // Fake carrier
        });
        console.log(`[Watchlist] Agency watching invalid/unauthorized entity status: ${watchRes.status()} (Expected 403)`);

        console.log("\n=== VALIDATION COMPLETE ===");

    } catch (e) {
        console.error("Test failed:", e);
    } finally {
        pool.end();
    }
}

verify();
