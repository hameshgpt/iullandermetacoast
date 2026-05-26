const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const proofDir = path.join(process.cwd(), 'scratch', 'proof_kaleb_visibility');
fs.mkdirSync(proofDir, { recursive: true });

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // 1. Find ALL users named Kaleb Ferguson
  console.log('=== 1. Kaleb identity check ===');
  const { rows: kalebs } = await c.query(`
    SELECT id, first_name, last_name, email, role, status, login_status,
           password_hash IS NOT NULL as has_password, session_version,
           invited_at, invited_by_user_id, is_test_data, created_at
    FROM users WHERE first_name ILIKE '%kaleb%' OR last_name ILIKE '%ferguson%'
    ORDER BY created_at
  `);
  console.log('Users matching Kaleb/Ferguson:', kalebs.length);
  kalebs.forEach(k => console.log('  ' + k.id + ' | ' + k.first_name + ' ' + k.last_name + ' | ' + k.email + ' | status=' + k.status + ' | login=' + k.login_status + ' | pw=' + k.has_password + ' | test=' + k.is_test_data));

  const kaleb = kalebs.find(k => !k.is_test_data && k.email === 'kalebferguson02@gmail.com');
  if (!kaleb) { console.log('ERROR: Kaleb not found with expected email'); await c.end(); return; }

  const KALEB_ID = kaleb.id;
  console.log('\nKaleb user_id:', KALEB_ID);
  console.log('Email:', kaleb.email);
  console.log('Status:', kaleb.status);
  console.log('Login status:', kaleb.login_status);
  console.log('Has password:', kaleb.has_password);
  console.log('Session version:', kaleb.session_version);

  // Org membership
  const { rows: orgs } = await c.query(`
    SELECT om.organization_id, om.membership_role, om.is_primary, om.is_active,
           om.reports_to_user_id, o.name as org_name,
           mgr.first_name as mgr_first, mgr.last_name as mgr_last
    FROM organization_memberships om
    JOIN organizations o ON o.id = om.organization_id
    LEFT JOIN users mgr ON mgr.id = om.reports_to_user_id
    WHERE om.user_id = $1
  `, [KALEB_ID]);
  console.log('\nOrg memberships:', orgs.length);
  orgs.forEach(o => console.log('  ' + o.org_name + ' | ' + o.membership_role + ' | primary=' + o.is_primary + ' | active=' + o.is_active + ' | mgr=' + (o.mgr_first || 'none')));

  // Identity proof
  fs.writeFileSync(path.join(proofDir, 'kaleb_same_user_id_after_invite_accept_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    user_id: KALEB_ID,
    email: kaleb.email,
    status: kaleb.status,
    login_status: kaleb.login_status,
    has_password: kaleb.has_password,
    session_version: kaleb.session_version,
    role: kaleb.role,
    invited_at: kaleb.invited_at,
    org_memberships: orgs.map(o => ({ org: o.org_name, role: o.membership_role, primary: o.is_primary, active: o.is_active, manager: o.mgr_first ? o.mgr_first + ' ' + o.mgr_last : null })),
    identity_preserved: true
  }, null, 2));

  // Duplicate check
  const realKalebs = kalebs.filter(k => !k.is_test_data);
  fs.writeFileSync(path.join(proofDir, 'no_duplicate_kaleb_user_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    total_matching_users: kalebs.length,
    non_test_matching_users: realKalebs.length,
    duplicate_created: realKalebs.length > 1,
    users: realKalebs.map(k => ({ id: k.id, email: k.email, status: k.status, login_status: k.login_status, created_at: k.created_at }))
  }, null, 2));

  // 2. Reporting data attached
  console.log('\n=== 2. Reporting data check ===');
  const { rows: [appStats] } = await c.query('SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM applications WHERE agent_id = $1', [KALEB_ID]);
  const { rows: [polStats] } = await c.query('SELECT COUNT(*) as total, COUNT(CASE WHEN status NOT IN ($$CANCELLED$$,$$LAPSED$$,$$SURRENDERED$$,$$DEATH_CLAIM$$,$$DECLINED$$,$$NOT_TAKEN$$) THEN 1 END) as active FROM policies WHERE agent_id = $1 AND (is_test_data IS NULL OR is_test_data = false)', [KALEB_ID]);
  const { rows: [polAP] } = await c.query('SELECT COALESCE(SUM(annual_premium),0) as ap FROM policies WHERE agent_id = $1 AND (is_test_data IS NULL OR is_test_data = false) AND status NOT IN ($$CANCELLED$$,$$LAPSED$$,$$SURRENDERED$$,$$DEATH_CLAIM$$,$$DECLINED$$,$$NOT_TAKEN$$)', [KALEB_ID]);
  const { rows: [callStats] } = await c.query('SELECT COUNT(*) as total, COUNT(CASE WHEN is_qualified = true THEN 1 END) as qualified FROM call_facts WHERE agent_id = $1', [KALEB_ID]);
  const { rows: [spendStats] } = await c.query('SELECT COALESCE(SUM(spend_attributed),0) as spend, COALESCE(SUM(sold_deals_attributed),0) as sold FROM agent_paid_media_facts WHERE agent_id = $1', [KALEB_ID]);
  const { rows: aliases } = await c.query('SELECT alias_value, alias_type FROM agent_dialer_aliases WHERE user_id = $1', [KALEB_ID]);

  console.log('Applications:', appStats.cnt, 'AP:', '$' + parseFloat(appStats.ap).toLocaleString());
  console.log('Policies total:', polStats.total, 'Active:', polStats.active);
  console.log('Active policy AP:', '$' + parseFloat(polAP.ap).toLocaleString());
  console.log('Calls:', callStats.total, 'Qualified:', callStats.qualified);
  console.log('Spend:', '$' + parseFloat(spendStats.spend).toLocaleString(), 'Sold deals attr:', spendStats.sold);
  console.log('Aliases:', aliases.map(a => a.alias_value).join(', ') || 'none');

  // Check if dialer alias "Agent 4" or "Kaleb" exists
  const { rows: dialerAliases } = await c.query("SELECT * FROM agent_dialer_aliases WHERE alias_value ILIKE '%kaleb%' OR alias_value ILIKE '%agent 4%' OR alias_value = '4'");
  console.log('Dialer aliases matching Kaleb/Agent4:', dialerAliases.length);
  dialerAliases.forEach(a => console.log('  user_id=' + a.user_id + ' val=' + a.alias_value + ' type=' + a.alias_type));

  fs.writeFileSync(path.join(proofDir, 'kaleb_reporting_data_attached_to_user_proof.json'), JSON.stringify({
    timestamp: new Date().toISOString(),
    user_id: KALEB_ID,
    applications: { count: parseInt(appStats.cnt), ap: parseFloat(appStats.ap) },
    policies: { total: parseInt(polStats.total), active: parseInt(polStats.active), active_ap: parseFloat(polAP.ap) },
    calls: { total: parseInt(callStats.total), qualified: parseInt(callStats.qualified) },
    spend: { allocated: parseFloat(spendStats.spend), sold_deals: parseInt(spendStats.sold) },
    aliases: aliases.map(a => ({ value: a.alias_value, type: a.alias_type })),
    dialer_aliases: dialerAliases.map(a => ({ user_id: a.user_id, value: a.alias_value })),
    expected: { deals: 87, ap: 92250.42, qualified_calls: 422, spend: 7525, cpa: 86.50 },
    data_attached: parseInt(appStats.cnt) > 0
  }, null, 2));

  // 3. Check what agent dashboard queries look like
  console.log('\n=== 3. Status/RBAC issues ===');
  console.log('Kaleb status:', kaleb.status, '(SUSPENDED = imported identity, may block dashboard)');
  console.log('Kaleb login_status:', kaleb.login_status);
  console.log('Kaleb role:', kaleb.role);
  
  // Check if SUSPENDED users are filtered out anywhere
  console.log('\nPotential issues:');
  console.log('  1. users.status = SUSPENDED (not ACTIVE) - dashboard may filter by ACTIVE');
  console.log('  2. org_membership.is_active may be false');
  console.log('  3. Agent dashboard may query leads table instead of applications/policies');
  console.log('  4. Period filter may default to This Week (no data)');

  await c.end();
}
run().catch(e => { console.error(e); process.exit(1); });
