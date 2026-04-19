import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const outDir = path.join(process.cwd(), 'Phase19-Dashboards');
const screenshotDir = path.join(process.cwd(), 'Phase19-Dashboards');
const pdfPath = path.join(outDir, 'Phase19_Role_Dashboards_Proof.pdf');

function encodeImage(fileName) {
    const p = path.join(screenshotDir, fileName);
    if (!fs.existsSync(p)) return '';
    const b64 = fs.readFileSync(p).toString('base64');
    return `data:image/png;base64,${b64}`;
}

const roles = [
    { title: 'Agent Dashboard', file: 'agent.png' },
    { title: 'Manager Dashboard', file: 'manager.png' },
    { title: 'Operations Dashboard', file: 'ops.png' },
    { title: 'Admin Dashboard', file: 'admin.png' },
    { title: 'Recruiting Dashboard', file: 'recruiter.png' }
];

let html = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: ui-sans-serif, system-ui, sans-serif; padding: 40px; background: #fff; }
        .page { page-break-after: always; text-align: center; padding-top: 20px; }
        h1 { color: #0f172a; margin-bottom: 5px; font-size: 24px; }
        p { color: #64748b; margin-top: 0; margin-bottom: 20px; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; }
        img { max-width: 100%; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); }
    </style>
</head>
<body>
`;

for (const role of roles) {
    const src = encodeImage(role.file);
    if (src) {
        html += `
        <div class="page">
            <h1>${role.title}</h1>
            <p>Meta Coast Financial CRM</p>
            <img src="${src}" />
        </div>
        `;
    }
}

html += `</body></html>`;

async function main() {
    console.log("Generating PDF...");
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({ 
        path: pdfPath, 
        format: 'A4', 
        landscape: true, 
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' }
    });
    console.log(`Saved PDF to ${pdfPath}`);
    await browser.close();
}

main().catch(console.error);
