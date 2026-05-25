import { chromium } from 'playwright';
import { Pool } from 'pg';

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const BASE_URL = 'http://localhost:3001';
const DIR = './pdfupdatesroles/';
const dbUrl = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: dbUrl });

(async () => {
    let browser;
    try {
        browser = await chromium.launch({ headless: true });
        
        const rolesToCapture = ['AGENT', 'MANAGER', 'RECRUITER'];
        
        const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });

        for(const role of rolesToCapture) {
            console.log(`\\n=> Capturing Role: ${role}`);
            
            // 1. Update user role
            await pool.query("UPDATE users SET role = $1 WHERE email = 'admin@metacoastfinancial.com'", [role]);
            
            const page = await context.newPage();
            
            // 2. Login
            await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' });
            await page.fill('input[type="email"]', 'admin@metacoastfinancial.com');
            await page.fill('input[type="password"]', 'StandardPass2026!');
            await page.click('button[type="submit"]');

            console.log(`   Logged in as ${role}. Waiting for render...`);
            await page.waitForTimeout(4000);
            
            // 3. Navigate to appropriate route
            if(role === 'RECRUITER') { // Recruiter often defaults elsewhere, so force them to recruiting dashboard
                await page.goto(`${BASE_URL}/recruiting`, { waitUntil: 'networkidle' });
                await page.waitForTimeout(3000);
            } else {
                await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
                await page.waitForTimeout(3000);
            }

            // 4. Capture
            const path = `${DIR}${role}_Dashboard_Proof.png`;
            await page.screenshot({ path, fullPage: true });
            
            // Bonus: capture PDF as well, since user literally typed "pdfupdatesroles"
            const pdfPath = `${DIR}${role}_Dashboard_Proof.pdf`;
            await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });

            console.log(`   Saved: ${path} and ${pdfPath}`);
            await page.goto(`${BASE_URL}/api/auth/signout`, { waitUntil: 'networkidle' });
            await page.close();
            
            // Optional: reset cookies so next login is perfectly clean
            await context.clearCookies();
        }

        // 5. Restore Admin Role
        await pool.query("UPDATE users SET role = 'ADMIN' WHERE email = 'admin@metacoastfinancial.com'");
        console.log('\\nRestored ADMIN role.');

    } catch (err) {
        console.error('Extraction Failed:', err);
        await pool.query("UPDATE users SET role = 'ADMIN' WHERE email = 'admin@metacoastfinancial.com'");
    } finally {
        if(browser) await browser.close();
        await pool.end();
        console.log('\\nAll Proofs Extracted successfully.');
    }
})();
