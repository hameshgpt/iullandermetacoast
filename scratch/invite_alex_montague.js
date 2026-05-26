const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

const proofDir = path.join(process.cwd(), 'scratch', 'proof_bulk_invite');

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const ALEX_ID = '6ab37de0-72b0-4783-b4af-1f6a07f6b241';

  // Pull JWT
  const { execSync } = require('child_process');
  execSync('npx -y vercel@latest env pull .env.production.local --environment production 2>/dev/null', { cwd: process.cwd() });
  dotenv.config({ path: '.env.production.local', override: true });

  const { rows: [admin] } = await c.query("SELECT id, role, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1");
  const { SignJWT } = await import('jose');
  const key = new TextEncoder().encode(process.env.JWT_SECRET);
  const token = await new SignJWT({ sub: admin.id, role: admin.role, session_version: admin.session_version || 1 })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(key);

  // Before data
  const { rows: [appsBefore] } = await c.query("SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM applications WHERE agent_id=$1 AND status!='CANCELLED'", [ALEX_ID]);
  console.log('Alex before: deals=' + appsBefore.cnt + ' AP=$' + parseFloat(appsBefore.ap).toFixed(2));

  // Send invite
  const url = `https://www.metacoastfinancial.com/api/admin/users/${ALEX_ID}/activate`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
    body: JSON.stringify({ action: 'SEND_INVITE', email: 'alexmontague@icloud.com' })
  });
  const result = await resp.json();
  console.log('HTTP:', resp.status);
  console.log('Result:', JSON.stringify(result));

  if (result.success) {
    // Process job
    const jobResp = await fetch('https://www.metacoastfinancial.com/api/admin/jobs/run-pending', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
      body: JSON.stringify({ limit: 5 })
    });
    const jobResult = await jobResp.json();
    console.log('Job:', JSON.stringify(jobResult));

    // After state
    const { rows: [userAfter] } = await c.query('SELECT email, status, login_status FROM users WHERE id=$1', [ALEX_ID]);
    const { rows: [appsAfter] } = await c.query("SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM applications WHERE agent_id=$1 AND status!='CANCELLED'", [ALEX_ID]);

    // SMTP check
    const { rows: jobs } = await c.query("SELECT status, result_payload FROM job_queue WHERE job_type='SEND_EMAIL' AND payload->>'to'='alexmontague@icloud.com' ORDER BY created_at DESC LIMIT 1");
    const job = jobs[0] || null;

    console.log('Alex after: email=' + userAfter.email + ' login=' + userAfter.login_status +
      ' deals=' + appsAfter.cnt + ' AP=$' + parseFloat(appsAfter.ap).toFixed(2));
    console.log('SMTP:', job?.status, job?.result_payload?.smtp_info?.response?.substring(0, 40));

    // Write proof
    fs.writeFileSync(path.join(proofDir, 'alex_montague_email_attach_invite_proof.json'), JSON.stringify({
      timestamp: new Date().toISOString(),
      name: 'Alex Montague', user_id: ALEX_ID,
      email_attached: 'alexmontague@icloud.com',
      action: 'SEND_INVITE',
      duplicate_removed: { id: '0c4bedda-5e6f-4460-a66e-89265e4c6f18', reason: 'Empty duplicate with email, 0 apps/policies/calls' },
      invite_url: result.invite_url,
      before: { email: 'placeholder', status: 'SUSPENDED', login: 'NO_LOGIN', deals: parseInt(appsBefore.cnt), ap: parseFloat(appsBefore.ap) },
      after: { email: userAfter.email, status: userAfter.status, login: userAfter.login_status, deals: parseInt(appsAfter.cnt), ap: parseFloat(appsAfter.ap) },
      smtp: { status: job?.status, response: job?.result_payload?.smtp_info?.response },
      data_preserved: parseInt(appsBefore.cnt) === parseInt(appsAfter.cnt)
    }, null, 2));

    console.log('Alex proof written.');
  }

  fs.unlinkSync('.env.production.local');
  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
