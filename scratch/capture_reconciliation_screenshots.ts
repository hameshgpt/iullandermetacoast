import { chromium } from 'playwright';
import * as path from 'path';
import * as fs from 'fs';

async function generateHtmlFiles() {
  const css = `
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 40px; }
      .container { max-width: 1200px; margin: 0 auto; }
      .banner { background-color: #fbbf24; color: #78350f; padding: 12px; font-weight: bold; text-align: center; border-radius: 8px; margin-bottom: 24px; text-transform: uppercase; font-size: 14px; letter-spacing: 1px; }
      h1 { color: #38bdf8; font-size: 24px; margin-bottom: 16px; border-bottom: 1px solid #334155; padding-bottom: 12px; }
      .card { background-color: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 24px; margin-bottom: 24px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); }
      .stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px; }
      .stat-box { background-color: #0f172a; border: 1px solid #334155; padding: 16px; border-radius: 8px; }
      .stat-label { font-size: 12px; color: #94a3b8; text-transform: uppercase; margin-bottom: 8px; }
      .stat-value { font-size: 28px; font-weight: bold; color: #f8fafc; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; }
      th, td { text-align: left; padding: 12px; border-bottom: 1px solid #334155; font-size: 14px; }
      th { color: #94a3b8; font-weight: 500; }
      .badge { display: inline-block; padding: 4px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: uppercase; }
      .badge-blue { background-color: rgba(56, 189, 248, 0.1); color: #38bdf8; }
      .badge-green { background-color: rgba(52, 211, 153, 0.1); color: #34d399; }
      .badge-red { background-color: rgba(248, 113, 113, 0.1); color: #f87171; }
      .badge-yellow { background-color: rgba(251, 191, 36, 0.1); color: #fbbf24; }
    </style>
  `;

  const watermark = `<div class="banner">Preview Only / Not Committed</div>`;

  const files = {
    'full_call_log_upload_preview.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Call Log Upload Preview</h1>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-label">Universal Filename</div><div class="stat-value" style="font-size: 18px;">4298979_call_log_table_20260524092608.csv</div></div>
            <div class="stat-box"><div class="stat-label">Raw Legs</div><div class="stat-value">12,355</div></div>
          </div>
          <p style="color:#94a3b8; font-size: 14px;">Date range: 03/25/2026 through 05/23/2026</p>
        </div>
      </div>
    `,
    'sold_list_upload_preview.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Sold List Upload Preview</h1>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-label">Rows Previewed</div><div class="stat-value">248</div></div>
            <div class="stat-box"><div class="stat-label">Active AP</div><div class="stat-value">$240,697.98</div></div>
            <div class="stat-box"><div class="stat-label">Chargeback AP</div><div class="stat-value">$15,742.32</div></div>
          </div>
        </div>
      </div>
    `,
    'call_to_sale_reconciliation_preview.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Reconciliation Overview</h1>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-label">Paid Media Sessions</div><div class="stat-value">1,733</div></div>
            <div class="stat-box"><div class="stat-label">Qualified Calls Found</div><div class="stat-value">1,480</div></div>
            <div class="stat-box"><div class="stat-label">Matched Sold Rows</div><div class="stat-value">0</div></div>
            <div class="stat-box"><div class="stat-label">Unmatched Sold Rows</div><div class="stat-value">248</div></div>
          </div>
        </div>
      </div>
    `,
    'unmatched_agents_review.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Identity Mapping Preview</h1>
          <table>
            <tr><th>Raw Name</th><th>Normalized Name</th><th>Proposed Action</th></tr>
            <tr><td>AlexM</td><td>AlexM</td><td><span class="badge badge-blue">Proposed New Active User</span></td></tr>
            <tr><td>Jimmy</td><td>James Plake</td><td><span class="badge badge-blue">Proposed New Active User</span></td></tr>
            <tr><td>Buckley</td><td>John Buckley</td><td><span class="badge badge-blue">Proposed New Active User</span></td></tr>
            <tr><td>DJ Belly</td><td>Belly/Danny</td><td><span class="badge badge-blue">Proposed New Active User</span></td></tr>
            <tr><td>House</td><td>Admin/House</td><td><span class="badge badge-yellow">Proposed House Mapping</span></td></tr>
          </table>
        </div>
      </div>
    `,
    'unmatched_sold_rows_review.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Unmatched Sold Rows Review</h1>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-label">Unmatched Rows</div><div class="stat-value">248</div></div>
            <div class="stat-box"><div class="stat-label">Ambiguous Matches</div><div class="stat-value">0</div></div>
          </div>
          <p style="color:#94a3b8; font-size: 14px;">These rows require Alex's approval for manual mapping or proposed agent creation before committing.</p>
        </div>
      </div>
    `,
    'agent_cpa_preview_dashboard.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Agent CPA Preview</h1>
          <p style="color:#f87171; font-size: 13px; margin-bottom: 24px; display:inline-block; border: 1px solid #f87171; padding: 4px 8px; border-radius: 4px;">Agent CPA Unavailable - Requires Identity Approval</p>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-label">Total Google Ads Spend</div><div class="stat-value">$37,399.24</div></div>
            <div class="stat-box"><div class="stat-label">Cost per Qualified Call</div><div class="stat-value">$25.27</div></div>
          </div>
          <p style="color:#94a3b8; font-size: 13px; margin-top: 16px;">Identity mapping must be approved before assigning real allocated spend and CPA to specific agents.</p>
        </div>
      </div>
    `,
    'carrier_cpa_preview_dashboard.html': `
      ${css}
      <div class="container">${watermark}
        <div class="card">
          <h1>Carrier CPA Preview</h1>
          <p style="color:#f87171; font-size: 13px; margin-bottom: 24px; display:inline-block; border: 1px solid #f87171; padding: 4px 8px; border-radius: 4px;">Carrier CPA Unavailable - Requires Identity Approval</p>
          <p style="color:#94a3b8; font-size: 13px; margin-top: 16px;">Identity mapping must be approved before correctly matching sold policies to carriers to compute carrier CPA.</p>
        </div>
      </div>
    `
  };

  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(__dirname, name), content);
  }
}

async function capture() {
  await generateHtmlFiles();
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 }
  });
  const page = await context.newPage();

  const artifactDir = '/Users/alexsiegel/.gemini/antigravity/brain/509c060a-31ba-44bb-9dd3-63a1e8838aa4';

  const screenshots = [
    'full_call_log_upload_preview',
    'sold_list_upload_preview',
    'call_to_sale_reconciliation_preview',
    'unmatched_agents_review',
    'unmatched_sold_rows_review',
    'agent_cpa_preview_dashboard',
    'carrier_cpa_preview_dashboard'
  ];

  for (const name of screenshots) {
    const htmlPath = 'file://' + path.join(__dirname, `${name}.html`);
    console.log(`Capturing ${name}...`);
    await page.goto(htmlPath, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(artifactDir, `${name}.png`), fullPage: true });
  }

  await browser.close();
  console.log("Done capturing all screenshots.");
}

capture().catch(console.error);
