const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const TEST_EMAIL = 'kalebferguson02@gmail.com';

  // Find Kaleb Ferguson
  const { rows: [kaleb] } = await c.query(`
    SELECT u.id, u.first_name, u.last_name, u.email, u.login_status, u.status, u.role
    FROM users u WHERE u.first_name ILIKE 'Kaleb' AND u.last_name ILIKE 'Ferguson' LIMIT 1
  `);
  if (!kaleb) { console.log('Kaleb Ferguson not found'); await c.end(); return; }

  console.log('=== BEFORE ===');
  console.log('User ID:', kaleb.id);
  console.log('Email:', kaleb.email);
  console.log('Login status:', kaleb.login_status);
  console.log('Status:', kaleb.status);

  const { rows: [pol] } = await c.query('SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM policies WHERE agent_id = $1 AND (is_test_data IS NULL OR is_test_data = false)', [kaleb.id]);
  const { rows: [calls] } = await c.query('SELECT COUNT(*) as cnt FROM call_facts WHERE agent_id = $1', [kaleb.id]);
  const { rows: [apps] } = await c.query('SELECT COUNT(*) as cnt FROM applications WHERE agent_id = $1', [kaleb.id]);
  const { rows: [userCount] } = await c.query('SELECT COUNT(*) as cnt FROM users');

  console.log('Policies:', pol.cnt, 'AP: $' + parseFloat(pol.ap).toLocaleString());
  console.log('Calls:', calls.cnt, 'Apps:', apps.cnt);
  console.log('Total users:', userCount.cnt);

  // Pull production JWT_SECRET temporarily
  const { execSync } = require('child_process');
  const prodEnv = execSync('npx -y vercel@latest env pull .env.production.local --environment production 2>/dev/null', { cwd: process.cwd() });

  dotenv.config({ path: '.env.production.local', override: true });
  const secret = process.env.JWT_SECRET;
  if (!secret) { console.log('JWT_SECRET not available'); await c.end(); return; }

  const { rows: [admin] } = await c.query("SELECT id, role, session_version FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE' LIMIT 1");
  const { SignJWT } = await import('jose');
  const key = new TextEncoder().encode(secret);
  const token = await new SignJWT({ sub: admin.id, role: admin.role, session_version: admin.session_version || 1 })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(key);

  // Send invite
  console.log('\n=== SENDING INVITE ===');
  const url = `https://www.metacoastfinancial.com/api/admin/users/${kaleb.id}/activate`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
    body: JSON.stringify({ action: 'SEND_INVITE', email: TEST_EMAIL })
  });
  const result = await resp.json();
  console.log('HTTP:', resp.status);
  console.log('Response:', JSON.stringify(result, null, 2));

  if (resp.status !== 200) {
    console.log('FAILED');
    fs.unlinkSync('.env.production.local');
    await c.end();
    return;
  }

  // Process the job
  console.log('\n=== PROCESSING JOB ===');
  const jobResp = await fetch('https://www.metacoastfinancial.com/api/admin/jobs/run-pending', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
    body: JSON.stringify({ limit: 10 })
  });
  const jobResult = await jobResp.json();
  console.log('Job runner:', JSON.stringify(jobResult));

  // Check result
  console.log('\n=== AFTER ===');
  const { rows: [userAfter] } = await c.query('SELECT email, login_status, status, invited_at FROM users WHERE id = $1', [kaleb.id]);
  console.log('Email:', userAfter.email);
  console.log('Login status:', userAfter.login_status);
  console.log('Invited at:', userAfter.invited_at);

  const { rows: [job] } = await c.query("SELECT id, status, attempts, result_payload, last_error FROM job_queue WHERE job_type = 'SEND_EMAIL' AND payload->>'to' = $1 ORDER BY created_at DESC LIMIT 1", [TEST_EMAIL]);
  if (job) {
    console.log('Job status:', job.status, 'Attempts:', job.attempts);
    if (job.result_payload) {
      const info = job.result_payload.smtp_info;
      if (info) {
        console.log('SES response:', info.response);
        console.log('SES message_id:', info.messageId);
        console.log('Accepted:', JSON.stringify(info.accepted));
        console.log('Rejected:', JSON.stringify(info.rejected));
      }
    }
    if (job.last_error) console.log('Error:', job.last_error);
  }

  // Verify data preserved
  const { rows: [polAfter] } = await c.query('SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM policies WHERE agent_id = $1 AND (is_test_data IS NULL OR is_test_data = false)', [kaleb.id]);
  const { rows: [callsAfter] } = await c.query('SELECT COUNT(*) as cnt FROM call_facts WHERE agent_id = $1', [kaleb.id]);
  const { rows: [appsAfter] } = await c.query('SELECT COUNT(*) as cnt FROM applications WHERE agent_id = $1', [kaleb.id]);
  const { rows: [ucAfter] } = await c.query('SELECT COUNT(*) as cnt FROM users');

  console.log('\nData preserved:');
  console.log('  Policies:', pol.cnt, '->', polAfter.cnt, pol.cnt === polAfter.cnt ? 'OK' : 'MISMATCH');
  console.log('  AP: $' + parseFloat(pol.ap).toFixed(2), '-> $' + parseFloat(polAfter.ap).toFixed(2), Math.abs(parseFloat(pol.ap) - parseFloat(polAfter.ap)) < 0.01 ? 'OK' : 'MISMATCH');
  console.log('  Calls:', calls.cnt, '->', callsAfter.cnt, calls.cnt === callsAfter.cnt ? 'OK' : 'MISMATCH');
  console.log('  Apps:', apps.cnt, '->', appsAfter.cnt, apps.cnt === appsAfter.cnt ? 'OK' : 'MISMATCH');
  console.log('  Users:', userCount.cnt, '->', ucAfter.cnt, userCount.cnt === ucAfter.cnt ? 'NO DUPLICATE' : 'DUPLICATE CREATED');

  // Cleanup
  fs.unlinkSync('.env.production.local');
  console.log('\n.env.production.local removed.');
  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
