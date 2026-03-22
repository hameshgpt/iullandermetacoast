import { chromium } from 'playwright';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

dotenv.config({ path: '.env.local' });
const pool = new Pool({ connectionString: process.env.POSTGRES_URL });
const BASE_URL = 'http://localhost:3001';

async function captureFlow(browser, role, username, password, runCustomFlow) {
    console.log(`Starting ${role} Flow...`);
    const context = await browser.newContext({ 
        recordVideo: { dir: 'audit-videos/' },
        viewport: { width: 1440, height: 900 }
    });
    const page = await context.newPage();

    try {
        await page.goto(`${BASE_URL}/auth`);
        await page.fill('input[name="email"]', username);
        await page.fill('input[name="password"]', password);
        await page.click('button[type="submit"]');
        await page.waitForTimeout(2000);
        
        await runCustomFlow(page, context);
        
        // Logout
        if (await page.locator('text=Sign out').isVisible()) {
            await page.click('text=Sign out');
            await page.waitForTimeout(1000);
        }
    } catch (e) {
        console.error(`${role} Flow Error:`, e);
    } finally {
        const videoPath = await page.video().path();
        await page.close();
        await context.close();
        
        // Rename video file
        const newPath = path.join('audit-videos', `${role}-flow.webm`);
        fs.renameSync(videoPath, newPath);
        return newPath;
    }
}

async function getDbMetrics(clientId) {
    const { rows: apps } = await pool.query(`SELECT id, monthly_premium, annual_premium FROM applications WHERE client_id = $1`, [clientId]);
    return { apps };
}

async function runProductionAudit() {
    if (!fs.existsSync('audit-videos')) fs.mkdirSync('audit-videos');
    if (!fs.existsSync('audit-screenshots')) fs.mkdirSync('audit-screenshots');

    const browser = await chromium.launch({ headless: true });

    // 1. AGENT FLOW + RACE CONDITION + DATA INTEGRITY
    const agentVideo = await captureFlow(browser, 'agent', 'agent@mcf.local', 'password123', async (page) => {
        // Create Client
        await page.click('text=Clients');
        await page.waitForTimeout(1000);
        await page.click('text=New Client');
        const uniqueName = `Trace ${Date.now()}`;
        await page.fill('input[name="first_name"]', uniqueName);
        await page.fill('input[name="last_name"]', 'Breaktest');
        await page.fill('input[name="email"]', 'trace@break.com');
        await page.fill('input[name="phone"]', '555-0199');
        await page.click('button:has-text("Create Client")');
        await page.waitForTimeout(1500);

        // Extract Client ID from URL
        const url = page.url();
        const clientId = url.split('/').pop();
        console.log(`Created Client: ${clientId}`);

        // Draft Application
        await page.click('text=Create Application');
        await page.waitForTimeout(1000);
        await page.fill('input[name="face_amount"]', '500000');
        await page.fill('input[name="monthly_premium"]', '100'); // Triggers $1200 annual implicitly
        
        // Race Condition Test: Double Click Rapidly
        await page.click('button:has-text("Draft Application")');
        await page.click('button:has-text("Draft Application")', { force: true }).catch(()=>null);
        await page.waitForTimeout(1500);

        // Data Integrity Check using PG Pool
        const metrics = await getDbMetrics(clientId);
        console.log(`Agent DB State: ${metrics.apps.length} Apps generated (Should be exactly 1 due to isPending lock).`);
        console.log(`Agent DB Computation: Monthly $${metrics.apps[0]?.monthly_premium} -> Annual $${metrics.apps[0]?.annual_premium}`);

        await page.screenshot({ path: `audit-screenshots/agent_db_integrity_${Date.now()}.png` });
        
        // Check Role Exploit
        await page.goto(`${BASE_URL}/dashboard/admin`);
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `audit-screenshots/agent_exploit_block_${Date.now()}.png` });
    });

    // 2. MANAGER FLOW
    await captureFlow(browser, 'manager', 'manager@mcf.local', 'password123', async (page) => {
        await page.waitForSelector('text=Team Active Pipeline');
        await page.screenshot({ path: `audit-screenshots/manager_dashboard_${Date.now()}.png` });
        await page.click('text=Clients');
        await page.waitForTimeout(1000);
    });

    // 3. OPS FLOW (Reconciliation Failure Simulation)
    await captureFlow(browser, 'ops', 'ops@mcf.local', 'password123', async (page) => {
        await page.click('text=Carrier Imports');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `audit-screenshots/ops_imports_${Date.now()}.png` });
    });

    // 4. ADMIN FLOW
    await captureFlow(browser, 'admin', 'admin@mcf.local', 'password123', async (page) => {
        await page.waitForSelector('text=System Production Metrics');
        await page.screenshot({ path: `audit-screenshots/admin_dashboard_${Date.now()}.png` });
    });

    // 5. RECRUITER FLOW
    await captureFlow(browser, 'recruiter', 'recruiter@mcf.local', 'password123', async (page) => {
        await page.waitForSelector('text=Active Applicants');
        await page.screenshot({ path: `audit-screenshots/recruiter_dashboard_${Date.now()}.png` });
    });

    await browser.close();
    await pool.end();
    
    console.log('Video captures complete. Converting to MP4...');
    
    // Convert WebM to MP4 using FFmpeg
    const vids = fs.readdirSync('audit-videos').filter(f => f.endsWith('.webm'));
    for (const vid of vids) {
        const name = vid.replace('.webm', '');
        console.log(`Converting ${vid} to ${name}.mp4...`);
        try {
            execSync(`ffmpeg -y -i audit-videos/${vid} -c:v libx264 -preset fast -crf 22 -c:a aac -b:a 128k audit-videos/${name}.mp4`, { stdio: 'ignore' });
            fs.unlinkSync(`audit-videos/${vid}`); // cleanup webm
        } catch(e) {
            console.error(`Failed to convert ${vid}`, e);
        }
    }
    
    console.log('Audit Sequence 100% Complete.');
}

runProductionAudit().catch(console.error);
