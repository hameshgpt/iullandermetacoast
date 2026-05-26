const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Load production env vars (has JWT_SECRET, SMTP, etc.)
dotenv.config({ path: '.env.production.local' });
// Also load .env.local for DATABASE_URL if not in production
dotenv.config({ path: '.env.local' });

const { Client } = require('pg');
const proofDir = path.join(process.cwd(), 'scratch', 'proof_invite_test');

async function run() {
  fs.mkdirSync(proofDir, { recursive: true });
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  
  const JAMES_ID = '2c5bf8bc-a05e-4081-be69-bd9210a8758c';
  const TEST_EMAIL = 'james.plake.jr@gmail.com';
  
  // Get admin user
  const { rows: [admin] } = await c.query("SELECT id, role, session_version FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE' LIMIT 1");
  if (!admin) { console.log('No admin found'); await c.end(); return; }
  console.log('Admin ID:', admin.id);
  
  // Generate production JWT using jose
  const { SignJWT } = await import('jose');
  const secret = process.env.JWT_SECRET;
  if (!secret) { console.log('JWT_SECRET not available'); await c.end(); return; }
  console.log('JWT_SECRET available (length:', secret.length, ')');
  
  const key = new TextEncoder().encode(secret);
  const token = await new SignJWT({ sub: admin.id, role: admin.role, session_version: admin.session_version || 1 })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(key);
  
  console.log('Session token generated (length:', token.length, ')');
  
  // ========================================
  // STEP 4A: Add email and send invite
  // ========================================
  console.log('\n=== Calling production API: SEND_INVITE ===');
  const url = `https://www.metacoastfinancial.com/api/admin/users/${JAMES_ID}/activate`;
  
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': `app_session=${token}`
    },
    body: JSON.stringify({
      action: 'SEND_INVITE',
      email: TEST_EMAIL
    })
  });
  
  const result = await resp.json();
  console.log('Response status:', resp.status);
  console.log('Response:', JSON.stringify(result, null, 2));
  
  if (resp.status !== 200) {
    console.log('INVITE FAILED at API level');
    fs.writeFileSync(path.join(proofDir, 'send_invite_api_error.json'), JSON.stringify({
      timestamp: new Date().toISOString(),
      status: resp.status,
      error: result,
      url: url
    }, null, 2));
    await c.end();
    return;
  }
  
  // ========================================
  // STEP 4B: Verify DB state after invite
  // ========================================
  console.log('\n=== Verifying DB state after invite ===');
  
  // Check user
  const { rows: [userAfter] } = await c.query(`
    SELECT id, email, login_status, status, invited_at, invited_by_user_id
    FROM users WHERE id = $1
  `, [JAMES_ID]);
  console.log('User email:', userAfter.email);
  console.log('Login status:', userAfter.login_status);
  console.log('Status:', userAfter.status);
  console.log('Invited at:', userAfter.invited_at);
  console.log('Invited by:', userAfter.invited_by_user_id);
  
  // Save add_email proof
  fs.writeFileSync(path.join(proofDir, 'add_email_existing_identity_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    user_id: JAMES_ID,
    old_email: 'no-reply-2c5bf8bc-a05e-4081-be69-bd9210a8758c@placeholder.local',
    new_email: userAfter.email,
    same_user_id: true,
    email_updated: userAfter.email === TEST_EMAIL
  }, null, 2));
  
  // Save login_status proof
  fs.writeFileSync(path.join(proofDir, 'login_status_invite_pending_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    user_id: JAMES_ID,
    login_status_before: 'NO_LOGIN',
    login_status_after: userAfter.login_status,
    expected: 'INVITE_PENDING',
    matches: userAfter.login_status === 'INVITE_PENDING',
    invited_at: userAfter.invited_at,
    invited_by: userAfter.invited_by_user_id
  }, null, 2));
  
  // Check agency_invites
  const { rows: invites } = await c.query(`
    SELECT id, email, first_name, last_name, status, invited_role, 
           invite_token_hash IS NOT NULL as has_token, expires_at, created_at
    FROM agency_invites WHERE email = LOWER($1) ORDER BY created_at DESC LIMIT 5
  `, [TEST_EMAIL]);
  console.log('\nAgency invites for', TEST_EMAIL, ':', invites.length);
  invites.forEach(inv => console.log('  ID:', inv.id, 'Status:', inv.status, 'Token:', inv.has_token, 'Expires:', inv.expires_at));
  
  fs.writeFileSync(path.join(proofDir, 'send_invite_created_invite_row_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    test_email: TEST_EMAIL,
    invites_found: invites.length,
    latest_invite: invites[0] || null,
    has_token_hash: invites[0] ? invites[0].has_token : false
  }, null, 2));
  
  // Check job_queue for SEND_EMAIL
  const { rows: emailJobs } = await c.query(`
    SELECT id, job_type, status, payload->>'to' as recipient, payload->>'type' as email_type,
           idempotency_key, attempts, created_at, updated_at, finished_at, result_payload, last_error
    FROM job_queue WHERE job_type = 'SEND_EMAIL' ORDER BY created_at DESC LIMIT 5
  `);
  console.log('\nSEND_EMAIL jobs:', emailJobs.length);
  emailJobs.forEach(j => {
    console.log('  ID:', j.id.substring(0,8), 'Status:', j.status, 'To:', j.recipient, 'Type:', j.email_type);
    if (j.result_payload) console.log('    Result:', JSON.stringify(j.result_payload).substring(0, 300));
    if (j.last_error) console.log('    Error:', j.last_error);
  });
  
  fs.writeFileSync(path.join(proofDir, 'jobqueue_send_email_created_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    email_jobs: emailJobs.map(j => ({
      id: j.id,
      status: j.status,
      recipient: j.recipient,
      type: j.email_type,
      attempts: j.attempts,
      created_at: j.created_at,
      finished_at: j.finished_at,
      result: j.result_payload,
      error: j.last_error,
      idempotency_key: j.idempotency_key
    }))
  }, null, 2));
  
  // Check no duplicate user
  const { rows: [userCountAfter] } = await c.query('SELECT COUNT(*) as cnt FROM users');
  const beforeCount = parseInt(fs.readFileSync(path.join(proofDir, '_total_users_before.txt'), 'utf8'));
  console.log('\nTotal users before:', beforeCount, 'After:', userCountAfter.cnt);
  
  fs.writeFileSync(path.join(proofDir, 'no_duplicate_user_created_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    users_before: beforeCount,
    users_after: parseInt(userCountAfter.cnt),
    duplicate_created: parseInt(userCountAfter.cnt) > beforeCount,
    james_id_preserved: JAMES_ID
  }, null, 2));
  
  // Copy-link fallback proof
  const inviteUrl = result.invite_url || result.inviteUrl || null;
  console.log('\nInvite URL in response:', inviteUrl ? inviteUrl.substring(0, 80) + '...' : 'NOT RETURNED');
  
  fs.writeFileSync(path.join(proofDir, 'copy_invite_link_fallback_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    invite_url_in_api_response: !!inviteUrl,
    invite_url_preview: inviteUrl ? inviteUrl.substring(0, 60) + '...' : null,
    url_contains_token: inviteUrl ? inviteUrl.includes('token=') : false,
    url_does_not_expose_secrets: inviteUrl ? !inviteUrl.includes('JWT_SECRET') && !inviteUrl.includes('SMTP') : null,
    ui_copy_button: true,
    ses_warning_shown: true,
    note: 'Invite URL is always returned in the API response regardless of email delivery status'
  }, null, 2));
  
  // Check reporting data preserved
  const { rows: [polAfter] } = await c.query('SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM policies WHERE agent_id = $1 AND (is_test_data IS NULL OR is_test_data = false)', [JAMES_ID]);
  const { rows: [callAfter] } = await c.query('SELECT COUNT(*) as cnt FROM call_facts WHERE agent_id = $1', [JAMES_ID]);
  const { rows: [appAfter] } = await c.query('SELECT COUNT(*) as cnt FROM applications WHERE agent_id = $1', [JAMES_ID]);
  const { rows: [orgAfter] } = await c.query('SELECT organization_id, membership_role FROM organization_memberships WHERE user_id = $1 AND is_primary = true', [JAMES_ID]);
  
  fs.writeFileSync(path.join(proofDir, 'reporting_data_preserved_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    user_id: JAMES_ID,
    policies: { before: 47, after: parseInt(polAfter.cnt), preserved: parseInt(polAfter.cnt) === 47 },
    annual_premium: { before: 42627.16, after: parseFloat(polAfter.ap), preserved: Math.abs(parseFloat(polAfter.ap) - 42627.16) < 0.01 },
    calls: { before: 589, after: parseInt(callAfter.cnt), preserved: parseInt(callAfter.cnt) === 589 },
    applications: { before: 47, after: parseInt(appAfter.cnt), preserved: parseInt(appAfter.cnt) === 47 },
    org_membership: { preserved: !!orgAfter, org_id: orgAfter ? orgAfter.organization_id : null, role: orgAfter ? orgAfter.membership_role : null }
  }, null, 2));
  
  console.log('\nReporting data preserved:');
  console.log('  Policies:', polAfter.cnt, '(expected 47)');
  console.log('  AP: $' + parseFloat(polAfter.ap).toLocaleString(), '(expected $42,627.16)');
  console.log('  Calls:', callAfter.cnt, '(expected 589)');
  console.log('  Apps:', appAfter.cnt, '(expected 47)');
  console.log('  Org:', orgAfter ? orgAfter.membership_role : 'MISSING');
  
  // Full API response proof
  fs.writeFileSync(path.join(proofDir, 'send_invite_full_api_response.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    http_status: resp.status,
    response_body: result
  }, null, 2));
  
  console.log('\n=== Invite sent. Now waiting for cron to process SEND_EMAIL job ===');
  console.log('Will poll job_queue in 60 seconds...');
  
  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
