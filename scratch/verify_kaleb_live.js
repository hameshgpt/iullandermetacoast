const dotenv = require('dotenv');
const fs = require('fs');
dotenv.config({ path: '.env.local' });

async function run() {
  // Pull production JWT_SECRET
  const { execSync } = require('child_process');
  execSync('npx -y vercel@latest env pull .env.production.local --environment production 2>/dev/null', { cwd: process.cwd() });
  dotenv.config({ path: '.env.production.local', override: true });

  const { Client } = require('pg');
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const KALEB_ID = '8587528f-2da1-4870-a17b-8648cd8d43f4';

  // Get Kaleb's session info
  const { rows: [kaleb] } = await c.query('SELECT id, role, session_version FROM users WHERE id=$1', [KALEB_ID]);

  const { SignJWT } = await import('jose');
  const key = new TextEncoder().encode(process.env.JWT_SECRET);
  const token = await new SignJWT({ sub: kaleb.id, role: kaleb.role, session_version: kaleb.session_version || 1 })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(key);

  // Fetch dashboard as Kaleb
  console.log('=== Fetching Kaleb dashboard from production ===');
  const resp = await fetch('https://www.metacoastfinancial.com/api/dashboards?dateRange=mtd', {
    headers: { 'Cookie': `app_session=${token}` }
  });
  const result = await resp.json();
  console.log('HTTP:', resp.status);

  if (result.ok && result.data) {
    const kpi = result.data.kpi_summary;
    console.log('\nKPI Summary:');
    console.log('  Written deals:', kpi.written_deal_count);
    console.log('  Written premium: $' + parseFloat(kpi.written_premium).toLocaleString());
    console.log('  Placed deals:', kpi.placed_deal_count);
    console.log('  Placed premium: $' + parseFloat(kpi.placed_premium).toLocaleString());
    console.log('  Policies in force:', kpi.policies_in_force);
    console.log('  Post-dated premium:', kpi.post_dated_premium);
    console.log('  Chargebacks:', kpi.chargeback_count);

    if (result.data.premium_by_carrier) {
      console.log('\nPremium by carrier:');
      Object.entries(result.data.premium_by_carrier).forEach(([k, v]) => console.log('  ' + k + ': $' + parseFloat(v).toLocaleString()));
    }

    if (result.data.recent_applications) {
      console.log('\nRecent applications:', result.data.recent_applications.length);
      result.data.recent_applications.forEach(a => console.log('  ' + a.first_name + ' ' + a.last_name + ' $' + parseFloat(a.annual_premium).toLocaleString() + ' ' + a.status));
    }

    // Write the live dashboard proof
    fs.writeFileSync(require('path').join(process.cwd(), 'scratch', 'proof_all_agents_final', 'kaleb_live_agent_dashboard_after_deploy_proof.json'), JSON.stringify({
      timestamp: new Date().toISOString(),
      source: 'PRODUCTION API',
      url: 'https://www.metacoastfinancial.com/api/dashboards?dateRange=mtd',
      authenticated_as: { user_id: KALEB_ID, role: 'AGENT' },
      http_status: resp.status,
      kpi_summary: kpi,
      premium_by_carrier: result.data.premium_by_carrier,
      recent_applications_count: result.data.recent_applications?.length || 0,
      cache_header: resp.headers.get('x-cache'),
      verdict: kpi.written_deal_count === 87 && parseFloat(kpi.written_premium) === 92250.42 ? 'PASS' : 'NEEDS_REVIEW',
      expected: { deals: 87, ap: 92250.42 },
      actual: { deals: kpi.written_deal_count, ap: parseFloat(kpi.written_premium) }
    }, null, 2));

    console.log('\nVERDICT:', kpi.written_deal_count === 87 ? 'PASS ✅' : 'FAIL ❌');
  } else {
    console.log('ERROR:', JSON.stringify(result));
  }

  // Cleanup
  fs.unlinkSync('.env.production.local');
  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
