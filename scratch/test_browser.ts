import { chromium } from 'playwright';

async function run() {
    try {
        console.log("Launching chromium...");
        const browser = await chromium.launch({ headless: true });
        console.log("Browser launched successfully!");
        await browser.close();
    } catch (e: any) {
        console.error("Browser launch failed:", e);
    }
}

run();
