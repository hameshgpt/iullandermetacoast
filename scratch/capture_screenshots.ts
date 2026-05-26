import { chromium } from 'playwright';
import { exec, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const envLocalPath = '/Users/alexsiegel/mcfcompanysite/.env.local';
const screenshotDir = '/Users/alexsiegel/.gemini/antigravity/brain/509c060a-31ba-44bb-9dd3-63a1e8838aa4';
const csvPath = '/Users/alexsiegel/Downloads/4298979_call_log_table_20260522165830.csv';

const mockUser = {
    id: "22222222-2222-2222-2222-222222222222",
    role: "ADMIN",
    organization_id: "11111111-1111-1111-1111-111111111111",
    membership_role: "ORG_ADMIN"
};

async function run() {
    console.log("=== STARTING LIVE SCREENSHOT CAPTURE PROCESS ===");

    if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
    }

    // 1. Append TEST_MOCK_USER to .env.local
    console.log("Injecting TEST_MOCK_USER backdoor into .env.local...");
    const originalEnv = fs.readFileSync(envLocalPath, 'utf8');
    const mockEnvLine = `\nTEST_MOCK_USER='${JSON.stringify(mockUser)}'\n`;
    fs.writeFileSync(envLocalPath, originalEnv + mockEnvLine);

    let devServer: ChildProcess | null = null;
    
    try {
        // 2. Launch Next.js dev server in the background
        console.log("Launching Next.js dev server locally...");
        devServer = exec('npx next dev -p 3000', { cwd: '/Users/alexsiegel/mcfcompanysite' });
        
        devServer.stdout?.on('data', (data) => console.log(`[Next.js stdout]: ${data.trim()}`));
        devServer.stderr?.on('data', (data) => console.error(`[Next.js stderr]: ${data.trim()}`));

        // Wait 8 seconds for the dev server to warm up
        console.log("Waiting 8 seconds for Next.js compilation...");
        await new Promise((resolve) => setTimeout(resolve, 8000));

        // 3. Launch Playwright headless browser
        console.log("Launching Playwright browser...");
        const browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({
            viewport: { width: 1280, height: 800 }
        });
        const page = await context.newPage();

        // 4. Navigate to Call Reports upload page
        console.log("Navigating to Call Reports Ingestion Page...");
        await page.goto('http://localhost:3000/admin/marketing/call-reports');
        await page.waitForTimeout(4000); // Wait for page to initialize

        // Capture: call_report_drag_drop_upload.png
        console.log("Capturing call_report_drag_drop_upload.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'call_report_drag_drop_upload.png'), fullPage: false });

        // 5. Upload Nextiva CSV to trigger preview
        console.log("Uploading Nextiva CSV file for preview diagnostics...");
        const fileInput = page.locator('input[type="file"]');
        await fileInput.setInputFiles(csvPath);

        // Wait for preview to render
        console.log("Waiting for preview diagnostics to compute...");
        await page.waitForSelector('text=Dry-Run Preview Diagnostics', { timeout: 15000 });
        await page.waitForTimeout(3500); // Allow data to paint

        // Capture: full_call_log_source_classification_preview.png
        console.log("Capturing full_call_log_source_classification_preview.png...");
        const previewHeader = page.locator('text=Dry-Run Preview Diagnostics');
        await previewHeader.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: path.join(screenshotDir, 'full_call_log_source_classification_preview.png') });

        // Capture: source_review_queue.png
        console.log("Capturing source_review_queue.png...");
        const sourceReviewHeader = page.locator('#source_review_queue');
        await sourceReviewHeader.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: path.join(screenshotDir, 'source_review_queue.png') });

        // Capture: call_report_upload_preview.png
        console.log("Capturing call_report_upload_preview.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'call_report_upload_preview.png') });

        // Scroll to reconstructed preview table and capture
        console.log("Scrolling to Reconstructed Call Fact Samples table...");
        const tableHeader = page.locator('text=Reconstructed Call Fact Samples');
        await tableHeader.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);

        // Capture: reconstructed_calls_preview.png
        console.log("Capturing reconstructed_calls_preview.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'reconstructed_calls_preview.png') });

        // 6. Commit the upload!
        console.log("Clicking 'Commit Ingestion' to save call facts and allocations...");
        await page.click('button:has-text("Commit Ingestion")', { force: true });
        
        // Wait for toast or refresh
        await page.waitForTimeout(7000); // Allow Neon DB writes and API reload

        // Refresh and check batches and unmatched review queue
        console.log("Refreshing batch history and review queue lists...");
        await page.reload();
        await page.waitForTimeout(4000);

        // Capture: call_source_registry_page.png
        console.log("Capturing call_source_registry_page.png...");
        const registrySection = page.locator('#call_source_registry_section');
        await registrySection.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: path.join(screenshotDir, 'call_source_registry_page.png') });

        // Capture unmatched calls queue screenshot
        console.log("Scrolling to Membership Review / Unmatched Agent Queue...");
        const unmatchedHeader = page.locator('text=Membership Review');
        await unmatchedHeader.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);

        // Capture: unmatched_calls_review.png
        console.log("Capturing unmatched_calls_review.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'unmatched_calls_review.png') });

        // Capture Ingestion Batch History
        console.log("Scrolling to Ingestion Batch History...");
        const historyHeader = page.locator('text=Ingestion Batch History');
        await historyHeader.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);

        // Capture: call_import_history.png
        console.log("Capturing call_import_history.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'call_import_history.png') });

        // 7. Navigate to Call Performance Dashboard (Agent View)
        console.log("Navigating to Call Performance Dashboard (Agent View)...");
        await page.goto('http://localhost:3000/admin/marketing/call-performance?period=all&groupBy=agent');
        await page.waitForTimeout(4000); // Let API queries complete

        // Capture: agent_call_performance_dashboard.png
        console.log("Capturing agent_call_performance_dashboard.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'agent_call_performance_dashboard.png') });

        // 8. Select Carrier View
        console.log("Switching to Carrier view...");
        await page.click('button:has-text("Carrier")', { force: true });
        await page.waitForTimeout(3000); // Wait for API update

        // Capture: carrier_call_performance_dashboard.png
        console.log("Capturing carrier_call_performance_dashboard.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'carrier_call_performance_dashboard.png') });

        // Capture: call_performance_paid_vs_nonpaid_breakdown.png
        console.log("Capturing call_performance_paid_vs_nonpaid_breakdown.png...");
        await page.screenshot({ path: path.join(screenshotDir, 'call_performance_paid_vs_nonpaid_breakdown.png') });

        console.log("Closing browser...");
        await browser.close();
        console.log("=== SCREENSHOT CAPTURE PROCESS COMPLETED SUCCESSFULLY ===");

    } catch (err: any) {
        console.error("Screenshot capture failed:", err);
    } finally {
        // Restore .env.local
        console.log("Restoring original .env.local...");
        fs.writeFileSync(envLocalPath, originalEnv);

        // Terminate dev server
        if (devServer) {
            console.log("Stopping Next.js dev server...");
            devServer.kill('SIGINT');
        }
    }
}

run();
