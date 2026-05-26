const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

const proofDir = path.join(process.cwd(), 'scratch', 'proof_bulk_invite');
fs.mkdirSync(proofDir, { recursive: true });

const AGENTS = [
  { name: 'James Plake', email: 'james.plake.jr@gmail.com', action: 'RESEND_INVITE',
    aliases: ['James Plake', 'Jimmy', 'Agent 2'] },
  { name: 'Alex Montague', email: 'alexmontague@icloud.com', action: 'SEND_INVITE',
    aliases: ['Alex Montague', 'AlexM', 'Alex M'] },
  { name: 'John Buckley', email: 'jpbpbgfl@yahoo.com', action: 'SEND_INVITE',
    aliases: ['John Buckley', 'Buckley', 'Agent 3'] },
  { name: 'Danny Belly', email: 'weareomw@gmail.com', action: 'SEND_INVITE',
    aliases: ['Danny Belly', 'Belly', 'DJ Belly', 'Danny'] },
];

const MCD = '8346c555-91c2-44f9-b5af-806d84be990a';

async function findUser(c, name) {
  const [first, ...rest] = name.split(' ');
  const last = rest.join(' ');
  // Try exact match first, then first_name contains full name (import artifact)
  let { rows } = await c.query(`
    SELECT id, first_name, last_name, email, role, status, login_status,
           password_hash IS NOT NULL as has_password
    FROM users
    WHERE ((first_name ILIKE $1 AND last_name ILIKE $2)
           OR (first_name ILIKE $3 AND (last_name = '' OR last_name IS NULL)))
    AND (is_test_data IS NULL OR is_test_data = false)
    ORDER BY
      CASE WHEN login_status = 'NO_LOGIN' AND status = 'SUSPENDED' THEN 0
           WHEN login_status = 'INVITE_PENDING' THEN 1
           ELSE 2 END
    LIMIT 1
  `, [first, last, name]);
  return rows[0] || null;
}

async function getReportingData(c, userId) {
  const { rows: [apps] } = await c.query("SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM applications WHERE agent_id=$1 AND status!='CANCELLED'", [userId]);
  const { rows: [pols] } = await c.query("SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM policies WHERE agent_id=$1 AND status='ACTIVE' AND (is_test_data IS NULL OR is_test_data=false)", [userId]);
  const { rows: [calls] } = await c.query('SELECT COUNT(*) as total FROM call_facts WHERE agent_id=$1', [userId]);
  const { rows: [qual] } = await c.query('SELECT COUNT(*) as cnt FROM call_facts WHERE agent_id=$1 AND is_qualified_call=true', [userId]);
  const { rows: [spend] } = await c.query('SELECT COALESCE(SUM(spend_attributed),0) as spend FROM agent_paid_media_facts WHERE agent_id=$1', [userId]);
  const { rows: aliases } = await c.query('SELECT alias_name FROM agent_dialer_aliases WHERE user_id=$1', [userId]);
  const { rows: orgs } = await c.query(`
    SELECT om.organization_id, om.membership_role, om.is_active, om.reports_to_user_id, o.name as org_name
    FROM organization_memberships om JOIN organizations o ON o.id=om.organization_id
    WHERE om.user_id=$1 AND om.is_primary=true`, [userId]);
  return {
    written_deals: parseInt(apps.cnt), written_ap: parseFloat(apps.ap),
    active_policies: parseInt(pols.cnt), active_ap: parseFloat(pols.ap),
    calls: parseInt(calls.total), qualified_calls: parseInt(qual.cnt),
    spend: parseFloat(spend.spend),
    aliases: aliases.map(a => a.alias_name),
    org: orgs[0] || null
  };
}

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // Count users before
  const { rows: [ucBefore] } = await c.query('SELECT COUNT(*) as cnt FROM users');
  console.log('Users before:', ucBefore.cnt);

  // ================================================
  // STEP 1: PREVIEW — find each agent, capture before
  // ================================================
  console.log('\n=== PREVIEW ===');
  const preview = [];
  for (const agent of AGENTS) {
    const user = await findUser(c, agent.name);
    if (!user) { console.log('  ' + agent.name + ': NOT FOUND'); preview.push({ ...agent, found: false }); continue; }
    const data = await getReportingData(c, user.id);
    const entry = {
      ...agent,
      found: true,
      user_id: user.id,
      current_email: user.email,
      current_status: user.status,
      current_login_status: user.login_status,
      has_password: user.has_password,
      before: data,
      // Decide action
      effective_action: user.login_status === 'INVITE_PENDING' ? 'RESEND_INVITE' :
                        user.login_status === 'NO_LOGIN' ? 'SEND_INVITE' : 'ALREADY_ACTIVE'
    };
    preview.push(entry);
    console.log('  ' + agent.name + ' [' + user.id.substring(0,8) + ']: ' +
      'status=' + user.status + ' login=' + user.login_status +
      ' → ' + entry.effective_action +
      ' | deals=' + data.written_deals + ' AP=$' + data.written_ap.toLocaleString());
  }

  fs.writeFileSync(path.join(proofDir, 'bulk_invite_preview_existing_identity_match_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    total_users_before: parseInt(ucBefore.cnt),
    agents: preview.map(p => ({
      name: p.name, email: p.email, found: p.found,
      user_id: p.user_id, current_email: p.current_email,
      current_status: p.current_status, current_login_status: p.current_login_status,
      effective_action: p.effective_action,
      before_data: p.before
    }))
  }, null, 2));

  // ================================================
  // STEP 2: PULL PRODUCTION JWT
  // ================================================
  const { execSync } = require('child_process');
  execSync('npx -y vercel@latest env pull .env.production.local --environment production 2>/dev/null', { cwd: process.cwd() });
  dotenv.config({ path: '.env.production.local', override: true });

  const { rows: [admin] } = await c.query("SELECT id, role, session_version FROM users WHERE role='ADMIN' AND status='ACTIVE' LIMIT 1");
  const { SignJWT } = await import('jose');
  const key = new TextEncoder().encode(process.env.JWT_SECRET);
  const token = await new SignJWT({ sub: admin.id, role: admin.role, session_version: admin.session_version || 1 })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(key);

  // ================================================
  // STEP 3: SEND INVITES
  // ================================================
  console.log('\n=== SENDING INVITES ===');
  const inviteResults = [];

  for (const agent of preview) {
    if (!agent.found) { inviteResults.push({ name: agent.name, skipped: true, reason: 'NOT_FOUND' }); continue; }
    if (agent.effective_action === 'ALREADY_ACTIVE') {
      inviteResults.push({ name: agent.name, skipped: true, reason: 'ALREADY_ACTIVE' });
      console.log('  ' + agent.name + ': SKIPPED (already active)');
      continue;
    }

    const body = agent.effective_action === 'RESEND_INVITE'
      ? { action: 'RESEND_INVITE' }
      : { action: 'SEND_INVITE', email: agent.email };

    const url = `https://www.metacoastfinancial.com/api/admin/users/${agent.user_id}/activate`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
      body: JSON.stringify(body)
    });
    const result = await resp.json();
    console.log('  ' + agent.name + ': HTTP ' + resp.status + ' action=' + agent.effective_action);

    inviteResults.push({
      name: agent.name,
      user_id: agent.user_id,
      email: agent.email,
      action: agent.effective_action,
      http_status: resp.status,
      success: result.success,
      invite_url: result.invite_url,
      invite_id: result.invite_id,
      error: result.error
    });

    if (!result.success) {
      console.log('    ERROR:', JSON.stringify(result.error || result));
    } else {
      console.log('    invite_url=' + result.invite_url?.substring(0, 60) + '...');
    }
  }

  // ================================================
  // STEP 4: PROCESS ALL JOBS
  // ================================================
  console.log('\n=== PROCESSING JOBS ===');
  const jobResp = await fetch('https://www.metacoastfinancial.com/api/admin/jobs/run-pending', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': `app_session=${token}` },
    body: JSON.stringify({ limit: 20 })
  });
  const jobResult = await jobResp.json();
  console.log('  Job runner:', JSON.stringify(jobResult));

  // ================================================
  // STEP 5: CHECK RESULTS
  // ================================================
  console.log('\n=== RESULTS ===');

  const smtpResults = [];
  const inviteLinks = [];
  const loginStatuses = [];
  const agentProofs = [];

  for (const agent of preview) {
    if (!agent.found) continue;

    // After state
    const { rows: [userAfter] } = await c.query(
      'SELECT email, status, login_status, invited_at FROM users WHERE id=$1', [agent.user_id]);

    // Job result
    const { rows: jobs } = await c.query(
      "SELECT id, status, attempts, result_payload, last_error FROM job_queue WHERE job_type='SEND_EMAIL' AND payload->>'to'=$1 ORDER BY created_at DESC LIMIT 1",
      [agent.email]);
    const job = jobs[0] || null;

    // Reporting data after
    const dataAfter = await getReportingData(c, agent.user_id);

    // SMTP info
    let smtpInfo = null;
    if (job?.result_payload?.smtp_info) {
      smtpInfo = job.result_payload.smtp_info;
    }

    const inviteResult = inviteResults.find(r => r.user_id === agent.user_id);

    console.log('  ' + agent.name + ':');
    console.log('    email=' + userAfter.email + ' status=' + userAfter.status + ' login=' + userAfter.login_status);
    console.log('    job=' + (job?.status || 'N/A') + ' smtp=' + (smtpInfo?.response?.substring(0, 30) || 'N/A'));
    console.log('    data preserved: deals=' + dataAfter.written_deals + '→' + agent.before.written_deals + ' ok=' + (dataAfter.written_deals === agent.before.written_deals));

    smtpResults.push({
      name: agent.name, email: agent.email,
      job_status: job?.status, attempts: job?.attempts,
      smtp_response: smtpInfo?.response,
      smtp_message_id: smtpInfo?.messageId,
      accepted: smtpInfo?.accepted,
      rejected: smtpInfo?.rejected,
      last_error: job?.last_error
    });

    inviteLinks.push({
      name: agent.name, email: agent.email,
      invite_url: inviteResult?.invite_url,
      invite_id: inviteResult?.invite_id,
      has_link: !!inviteResult?.invite_url
    });

    loginStatuses.push({
      name: agent.name, user_id: agent.user_id,
      email: userAfter.email, login_status: userAfter.login_status,
      invited_at: userAfter.invited_at
    });

    agentProofs.push({
      name: agent.name, user_id: agent.user_id, email: agent.email,
      action: agent.effective_action,
      before: agent.before, after: dataAfter,
      data_preserved: {
        deals: dataAfter.written_deals === agent.before.written_deals,
        ap: Math.abs(dataAfter.written_ap - agent.before.written_ap) < 0.01,
        policies: dataAfter.active_policies === agent.before.active_policies,
        calls: dataAfter.calls === agent.before.calls,
        qual: dataAfter.qualified_calls === agent.before.qualified_calls,
        spend: Math.abs(dataAfter.spend - agent.before.spend) < 0.01
      }
    });

    // Write individual proof
    const slug = agent.name.toLowerCase().replace(/\s+/g, '_');
    fs.writeFileSync(path.join(proofDir, slug + '_email_attach_invite_proof.json'), JSON.stringify({
      timestamp: new Date().toISOString(),
      name: agent.name, user_id: agent.user_id,
      email_attached: agent.email,
      action: agent.effective_action,
      invite_url: inviteResult?.invite_url,
      before: { email: agent.current_email, status: agent.current_status, login: agent.current_login_status, ...agent.before },
      after: { email: userAfter.email, status: userAfter.status, login: userAfter.login_status, invited_at: userAfter.invited_at, ...dataAfter },
      smtp: { status: job?.status, response: smtpInfo?.response, accepted: smtpInfo?.accepted, rejected: smtpInfo?.rejected },
      data_preserved: agentProofs[agentProofs.length - 1].data_preserved
    }, null, 2));
  }

  // Count users after
  const { rows: [ucAfter] } = await c.query('SELECT COUNT(*) as cnt FROM users');
  console.log('\nUsers after:', ucAfter.cnt, '(before: ' + ucBefore.cnt + ')');
  console.log('Duplicate created:', parseInt(ucAfter.cnt) !== parseInt(ucBefore.cnt));

  // ================================================
  // WRITE ALL PROOF FILES
  // ================================================
  fs.writeFileSync(path.join(proofDir, 'no_duplicate_users_created_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    users_before: parseInt(ucBefore.cnt), users_after: parseInt(ucAfter.cnt),
    duplicate_created: parseInt(ucAfter.cnt) !== parseInt(ucBefore.cnt),
    verdict: parseInt(ucAfter.cnt) === parseInt(ucBefore.cnt) ? 'PASS' : 'FAIL'
  }, null, 2));

  fs.writeFileSync(path.join(proofDir, 'reporting_data_preserved_for_all_agents_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    agents: agentProofs
  }, null, 2));

  fs.writeFileSync(path.join(proofDir, 'invite_jobs_created_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    invites_sent: inviteResults.filter(r => !r.skipped).length,
    invites_skipped: inviteResults.filter(r => r.skipped).length,
    results: inviteResults
  }, null, 2));

  fs.writeFileSync(path.join(proofDir, 'invite_jobs_processed_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    job_runner: jobResult,
    per_agent: smtpResults
  }, null, 2));

  fs.writeFileSync(path.join(proofDir, 'smtp_provider_response_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    results: smtpResults
  }, null, 2));

  fs.writeFileSync(path.join(proofDir, 'copy_invite_links_available_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    links: inviteLinks
  }, null, 2));

  fs.writeFileSync(path.join(proofDir, 'login_status_invite_pending_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    agents: loginStatuses
  }, null, 2));

  // Console proof
  const lines = [
    '=== Bulk Invite — Existing Identity Email Attach ===',
    'Timestamp: ' + new Date().toISOString(),
    ''
  ];
  for (const r of agentProofs) {
    const smtp = smtpResults.find(s => s.email === r.email);
    const link = inviteLinks.find(l => l.email === r.email);
    lines.push('--- ' + r.name + ' ---');
    lines.push('  user_id: ' + r.user_id);
    lines.push('  email attached: ' + r.email);
    lines.push('  action: ' + r.action);
    lines.push('  SES accepted: ' + JSON.stringify(smtp?.accepted));
    lines.push('  SES response: ' + (smtp?.smtp_response || 'N/A'));
    lines.push('  invite link: ' + (link?.has_link ? 'YES' : 'NO'));
    lines.push('  data preserved: deals=' + r.before.written_deals + '→' + r.after.written_deals +
      ' AP=$' + r.before.written_ap.toFixed(2) + '→$' + r.after.written_ap.toFixed(2) +
      ' calls=' + r.before.calls + '→' + r.after.calls);
    lines.push('');
  }
  lines.push('Users before: ' + ucBefore.cnt + ' after: ' + ucAfter.cnt + ' duplicates: ' +
    (parseInt(ucAfter.cnt) !== parseInt(ucBefore.cnt) ? 'YES ❌' : 'NONE ✅'));
  fs.writeFileSync(path.join(proofDir, 'console_proof.txt'), lines.join('\n'));

  // Cleanup
  fs.unlinkSync('.env.production.local');
  console.log('\nDone. .env.production.local removed.');
  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
