import { chromium } from 'playwright';
import path from 'path';

async function main() {
    console.log('Launching browser...');
    const browser = await chromium.launch();
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    console.log('Navigating to preview...');
    await page.goto('http://localhost:3000/preview', { waitUntil: 'networkidle' });

    // Wait a brief moment for external fonts and animations to settle
    await page.waitForTimeout(2000);

    const outDir = path.resolve(__dirname, '../admin_redesign_pdfs');

    console.log('Capturing full dashboard PDF...');
    await page.pdf({
        path: path.join(outDir, '01_Full_Premium_Admin_Dashboard.pdf'),
        format: 'A3', // Gives it a nice wide premium canvas
        printBackground: true,
        margin: { top: '0.5in', bottom: '0.5in', right: '0.5in', left: '0.5in' }
    });

    console.log('Capturing Zone 1 (Overview) PNG to convert to PDF later if strictly required, but passing true PDF regions is hard. Using locator screenshot.');
    
    // As a bonus, capture high fidelity PNGs of the zones since PDFs of exact pixel zones are very hard to frame perfectly. 
    // Wait, the user specifically asked for "pdf screen shots".
    // I can put the PNGs inside HTML and print the HTML to PDF!
    // Or just use Playwright's locator to screenshot, since Playwright can't natively .pdf() a specific locator.
    
    const zone1 = page.getByTestId('zone1-finance');
    const zone1Parent = zone1.locator('..'); 
    await zone1Parent.screenshot({ path: path.join(outDir, 'Zone_1_Hero.png') });

    const zone2 = page.getByTestId('zone2-queue');
    const zone2Parent = zone2.locator('..'); 
    await zone2Parent.screenshot({ path: path.join(outDir, 'Zone_2_Action_Inbox.png') });

    const zone3 = page.getByTestId('zone3-perf');
    const zone3Parent = zone3.locator('..'); 
    await zone3Parent.screenshot({ path: path.join(outDir, 'Zone_3_Performance.png') });

    const zone4 = page.getByTestId('zone4-attrib');
    const zone4Parent = zone4.locator('..'); 
    await zone4Parent.screenshot({ path: path.join(outDir, 'Zone_4_Attribution.png') });

    console.log('Done capturing base images. Wrapping into PDFs...');

    // Quick html-to-pdf wrappers for exact zone PDFs
    const makePdf = async (imgName: string, outName: string) => {
        const dummyPage = await context.newPage();
        const absoluteImgPath = 'file://' + path.join(outDir, imgName);
        await dummyPage.setContent(`
            <html>
                <style>body { margin: 0; padding: 20px; background: #fafafb; display: flex; justify-content: center; align-items: flex-start; }</style>
                <body><img src="${absoluteImgPath}" style="max-width: 100%; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.05);" /></body>
            </html>
        `);
        await dummyPage.waitForLoadState('networkidle');
        await dummyPage.pdf({
            path: path.join(outDir, outName),
            printBackground: true,
            format: 'A4',
            landscape: true
        });
        await dummyPage.close();
    };

    await makePdf('Zone_1_Hero.png', '02_Zone_1_Hero.pdf');
    await makePdf('Zone_2_Action_Inbox.png', '03_Zone_2_Action_Inbox.pdf');
    await makePdf('Zone_3_Performance.png', '04_Zone_3_Performance.pdf');
    await makePdf('Zone_4_Attribution.png', '05_Zone_4_Attribution.pdf');

    await browser.close();
    console.log('PDF generation complete! Located in admin_redesign_pdfs/');
}

main().catch(e => {
    console.error(e);
    process.exit(1);
});
