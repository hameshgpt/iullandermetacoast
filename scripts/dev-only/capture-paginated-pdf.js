const puppeteer = require('puppeteer');

(async () => {
    console.log('Launching browser...');
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    
    // Set viewport exactly to standard desktop width to format screenshots perfectly
    await page.setViewport({ width: 1440, height: 900 });
    
    console.log('Navigating and capturing...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });
    await page.emulateMediaType('screen');
    
    // By matching the PDF size to the viewport, it acts as a perfect slide deck of 1440x900 screenshots one by one
    await page.pdf({
        path: 'ELITE_V4_PAGINATED_SCREENSHOTS.pdf',
        width: '1440px',
        height: '900px',
        printBackground: true
    });

    console.log('Success! Paginated PDF generated.');
    await browser.close();
})();
