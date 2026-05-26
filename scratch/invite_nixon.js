const dotenv = require('dotenv');
const crypto = require('crypto');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  const EMAIL = 'npierre1992@gmail.com';
  const FIRST = 'Nixon';
  const LAST = 'Pierre';
  const META_COAST_DIRECT = '8346c555-91c2-44f9-b5af-806d84be990a';
  const ADMIN_ID = '22222222-2222-2222-2222-222222222222';

  // 1. Find existing Nixon Pierre
  const { rows: [nixon] } = await c.query(
    "SELECT id, first_name, last_name, email, status, login_status FROM users WHERE TRIM(first_name) ILIKE $1 AND TRIM(last_name) ILIKE $2 AND (is_test_data IS NULL OR is_test_data=false) LIMIT 1",
    [FIRST, LAST]
  );
  if (!nixon) { console.error('Nixon Pierre not found!'); process.exit(1); }
  console.log('Found: id=' + nixon.id + ' email=' + nixon.email + ' login_status=' + nixon.login_status);

  // 2. Check no dupe email
  const { rows: dupes } = await c.query("SELECT id FROM users WHERE email=$1 AND id!=$2", [EMAIL, nixon.id]);
  if (dupes.length > 0) { console.error('Email already in use by another user!'); process.exit(1); }

  // 3. Record production data before
  const { rows: [appsBefore] } = await c.query("SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM applications WHERE agent_id=$1 AND status!='CANCELLED'", [nixon.id]);
  const { rows: [callsBefore] } = await c.query("SELECT COUNT(*) as cnt FROM call_facts WHERE agent_id=$1", [nixon.id]);
  console.log('Before: deals=' + appsBefore.cnt + ' AP=$' + Number(appsBefore.ap).toLocaleString() + ' calls=' + callsBefore.cnt);

  // 4. Update email on user record
  await c.query("UPDATE users SET email=$1, login_status='INVITE_PENDING', updated_at=NOW(), invited_at=NOW(), invited_by_user_id=$2 WHERE id=$3", [EMAIL, ADMIN_ID, nixon.id]);

  // 5. Create invite token (matching existing flow)
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  // 6. Get org membership info
  const { rows: [orgMem] } = await c.query(
    "SELECT organization_id, membership_role, reports_to_user_id FROM organization_memberships WHERE user_id=$1 AND is_primary=true AND is_active=true",
    [nixon.id]
  );
  const orgId = orgMem?.organization_id || META_COAST_DIRECT;
  const invitedRole = orgMem?.membership_role || 'ORG_AGENT';
  const reportsTo = orgMem?.reports_to_user_id || ADMIN_ID;

  // 7. Insert agency_invite record
  const { rows: [invite] } = await c.query(`
    INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, reports_to_user_id, invite_token_hash, expires_at)
    VALUES ($1, LOWER($2), $3, $4, $5, $6, $7, $8, NOW() + INTERVAL '7 days')
    RETURNING id
  `, [orgId, EMAIL, FIRST, LAST, invitedRole, ADMIN_ID, reportsTo, tokenHash]);
  console.log('Invite created: id=' + invite.id);

  const inviteUrl = 'https://www.metacoastfinancial.com/invites/accept?token=' + rawToken;

  // 8. Send email via SES
  const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');
  const ses = new SESClient({ region: 'us-east-1' });
  const emailCmd = new SendEmailCommand({
    Source: 'Meta Coast Financial <no-reply@metacoastfinancial.com>',
    Destination: { ToAddresses: [EMAIL] },
    Message: {
      Subject: { Data: "You're Invited to Meta Coast Financial" },
      Body: {
        Html: {
          Data: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #1e293b;">Welcome to Meta Coast Financial</h2>
              <p>Hi ${FIRST},</p>
              <p>You've been invited to join the Meta Coast Financial platform. Click the button below to set up your account and access your dashboard.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${inviteUrl}" style="background-color: #0f766e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept Invitation</a>
              </div>
              <p style="color: #64748b; font-size: 13px;">This invitation expires in 7 days. If you didn't expect this email, you can safely ignore it.</p>
              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
              <p style="color: #94a3b8; font-size: 12px;">Meta Coast Financial</p>
            </div>
          `
        }
      }
    }
  });

  try {
    const result = await ses.send(emailCmd);
    console.log('SES MessageId: ' + result.MessageId);
    console.log('Email sent to: ' + EMAIL);
  } catch (e) {
    console.error('SES error:', e.message);
  }

  // 9. Verify production data after
  const { rows: [appsAfter] } = await c.query("SELECT COUNT(*) as cnt, COALESCE(SUM(annual_premium),0) as ap FROM applications WHERE agent_id=$1 AND status!='CANCELLED'", [nixon.id]);
  console.log('After: deals=' + appsAfter.cnt + ' AP=$' + Number(appsAfter.ap).toLocaleString());

  // 10. Verify updated user
  const { rows: [updated] } = await c.query("SELECT email, login_status, status FROM users WHERE id=$1", [nixon.id]);
  console.log('User: email=' + updated.email + ' login_status=' + updated.login_status + ' status=' + updated.status);

  // 11. Total users check
  const { rows: [uc] } = await c.query('SELECT COUNT(*) as cnt FROM users');
  console.log('Total users: ' + uc.cnt);

  // 12. Copy invite link
  console.log('\n=== COPY INVITE LINK ===');
  console.log(inviteUrl);

  await c.end();
})();
