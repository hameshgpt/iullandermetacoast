const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  try {
    console.log('Launching browser...');
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    
    // Set a wide desktop viewport for the premium layout to render correctly
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
    
    console.log('Navigating to http://localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });
    
    // Allow any subtle CSS animations or fonts to fully settle
    await new Promise(r => setTimeout(r, 2000));
    
    // Calculate full document height for a continuous scroll PDF
    const bodyHeight = await page.evaluate(() => document.body.scrollHeight);
    console.log(`Document layout captured. Height: ${bodyHeight}px`);
    
    const pdfPath = path.join(__dirname, 'Meta_Coast_Financial_Redesign.pdf');
    
    console.log('Generating high-resolution PDF...');
    await page.pdf({
      path: pdfPath,
      height: bodyHeight + 'px',
      width: '1440px',
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 }
    });

    await browser.close();
    console.log('Success! PDF saved to: ' + pdfPath);
  } catch (err) {
    console.error('Error generating PDF:', err);
    process.exit(1);
  }
})();
