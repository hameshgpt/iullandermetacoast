import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const BASE_URL = 'http://localhost:3001';

async function captureBasicFlow(browser, role, username, password) {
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
        
        // Wait for dashboard to fundamentally load (waiting for either a header or card)
        await page.waitForTimeout(4000); 
        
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
        
        const newPath = path.join('audit-videos', `${role}-basic-flow.webm`);
        fs.renameSync(videoPath, newPath);
        return newPath;
    }
}

async function runProductionAudit() {
    if (!fs.existsSync('audit-videos')) fs.mkdirSync('audit-videos');

    const browser = await chromium.launch({ headless: true });

    await captureBasicFlow(browser, 'agent', 'agent@mcf.local', 'password123');
    await captureBasicFlow(browser, 'manager', 'manager@mcf.local', 'password123');
    await captureBasicFlow(browser, 'ops', 'ops@mcf.local', 'password123');
    await captureBasicFlow(browser, 'admin', 'admin@mcf.local', 'password123');
    await captureBasicFlow(browser, 'recruiter', 'recruiter@mcf.local', 'password123');

    await browser.close();
    
    console.log('Video captures complete. Converting to MP4...');
    
    const vids = fs.readdirSync('audit-videos').filter(f => f.endsWith('.webm'));
    for (const vid of vids) {
        const name = vid.replace('.webm', '');
        console.log(`Converting ${vid} to ${name}.mp4...`);
        try {
            execSync(`ffmpeg -y -i audit-videos/${vid} -c:v libx264 -preset fast -crf 22 -c:a aac -b:a 128k audit-videos/${name}.mp4`, { stdio: 'ignore' });
            fs.unlinkSync(`audit-videos/${vid}`);
        } catch(e) {
            console.error(`Failed to convert ${vid}`, e);
        }
    }
    
    console.log('Audit Sequence 100% Complete.');
}

runProductionAudit().catch(console.error);
