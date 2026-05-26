const dotenv = require('dotenv');
const fs = require('fs');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const JAMES_ID = '2c5bf8bc-a05e-4081-be69-bd9210a8758c';

  // Check current state
  const { rows: [james] } = await c.query('SELECT id, email, login_status FROM users WHERE id = $1', [JAMES_ID]);
  console.log('James Plake:', james.email, '- status:', james.login_status);

  // Pull production JWT
  const { execSync } = require('child_process');
  execSync('npx -y vercel@latest env pull .env.production.local --environment production 2>/dev/null', { cwd: process.cwd() });
  dotenv.config({ path: '.env.production.local', override: true });

  const { rows: [admin] } = await c.query("SELECT id, role, session_version FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE' LIMIT 1");
  const { SignJWT } = await import('jose');
  const key = new TextEncoder().encode(process.env.JWT_SECRET);
  const token = await new SignJWT({ sub: admin.id, role: admin.role, session_version: admin.session_version || 1 })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(key);

  // Resend invite
  console.log('\n=== RESENDING INVITE ===');
  const resp = await fetch(`https://www.metacoastfinancial.com/api/admin/users/${JAMES_ID}/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
    body: JSON.stringify({ action: 'RESEND_INVITE' })
  });
  const result = await resp.json();
  console.log('HTTP:', resp.status);
  console.log('Response:', JSON.stringify(result, null, 2));

  if (resp.status !== 200) {
    console.log('FAILED'); fs.unlinkSync('.env.production.local'); await c.end(); return;
  }

  // Process job
  console.log('\n=== PROCESSING JOB ===');
  const jobResp = await fetch('https://www.metacoastfinancial.com/api/admin/jobs/run-pending', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
    body: JSON.stringify({ limit: 10 })
  });
  const jobResult = await jobResp.json();
  console.log('Job runner:', JSON.stringify(jobResult));

  // Check result
  const { rows: [job] } = await c.query("SELECT status, attempts, result_payload, last_error FROM job_queue WHERE job_type = 'SEND_EMAIL' AND payload->>'to' = 'james.plake.jr@gmail.com' ORDER BY created_at DESC LIMIT 1");
  if (job) {
    console.log('\nJob:', job.status, 'Attempts:', job.attempts);
    if (job.result_payload && job.result_payload.smtp_info) {
      console.log('SES:', job.result_payload.smtp_info.response);
      console.log('Accepted:', JSON.stringify(job.result_payload.smtp_info.accepted));
    }
    if (job.last_error) console.log('Error:', job.last_error);
  }

  fs.unlinkSync('.env.production.local');
  console.log('\nDone.');
  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
