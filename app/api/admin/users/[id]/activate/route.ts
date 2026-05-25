import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import crypto from 'crypto';
import { emitSystemEvent } from '@/lib/services/event.service';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

const ADMIN_HOUSE_ID = '22222222-2222-2222-2222-222222222222';

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Only Admins can activate user identities' }, { status: 403 });
        }

        const body = await req.json();
        const { action, email, role, reports_to_user_id, additional_aliases } = body;

        if (!action || !['ADD_EMAIL_ONLY', 'SEND_INVITE', 'RESEND_INVITE'].includes(action)) {
            return NextResponse.json({ error: 'Invalid action. Must be ADD_EMAIL_ONLY, SEND_INVITE, or RESEND_INVITE' }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Fetch current user
            const { rows: [user] } = await client.query(
                'SELECT id, first_name, last_name, email, role, status, login_status, password_hash FROM users WHERE id = $1 FOR UPDATE',
                [params.id]
            );
            if (!user) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: 'User not found' }, { status: 404 });
            }

            let inviteUrl: string | null = null;
            let inviteId: string | null = null;

            if (action === 'RESEND_INVITE') {
                // Must be INVITE_PENDING
                if (user.login_status !== 'INVITE_PENDING') {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ error: 'User is not in INVITE_PENDING status. Cannot resend.' }, { status: 400 });
                }

                // Expire/revoke old pending invites
                await client.query(
                    "UPDATE agency_invites SET status = 'REVOKED', updated_at = NOW() WHERE email = LOWER($1) AND status = 'PENDING'",
                    [user.email]
                );

                // Create new invite
                const rawToken = crypto.randomBytes(32).toString('hex');
                const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

                // Get org info
                const { rows: [orgMem] } = await client.query(
                    'SELECT organization_id, membership_role, reports_to_user_id FROM organization_memberships WHERE user_id = $1 AND is_primary = true AND is_active = true',
                    [params.id]
                );
                const orgId = orgMem?.organization_id;
                const invitedRole = orgMem?.membership_role || 'ORG_AGENT';
                const reportsTo = orgMem?.reports_to_user_id || ADMIN_HOUSE_ID;

                const { rows: [newInvite] } = await client.query(`
                    INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, reports_to_user_id, invite_token_hash, expires_at)
                    VALUES ($1, LOWER($2), $3, $4, $5, $6, $7, $8, NOW() + INTERVAL '7 days')
                    RETURNING id
                `, [orgId, user.email, user.first_name, user.last_name, invitedRole, admin.id, reportsTo, tokenHash]);
                inviteId = newInvite.id;

                // Update invited_at
                await client.query(
                    'UPDATE users SET invited_at = NOW(), invited_by_user_id = $1 WHERE id = $2',
                    [admin.id, params.id]
                );

                // Build invite URL
                const protocol = req.headers.get('x-forwarded-proto') || 'http';
                const host = req.headers.get('host');
                inviteUrl = `${protocol}://${host}/invites/accept?token=${rawToken}`;

                // Queue email
                const { JobQueueService } = await import('@/lib/services/job-queue.service');
                await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                    type: 'ONBOARDING',
                    to: user.email,
                    subject: `You've been invited to join Meta Coast Financial CRM`,
                    text: `Hi ${user.first_name}, click here to set up your account: ${inviteUrl}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                            <h2 style="color: #0F172A;">Join Meta Coast Financial CRM</h2>
                            <p>Hi ${user.first_name},</p>
                            <p>You have been invited to join the Meta Coast CRM platform. Click the button below to set up your password and access your account:</p>
                            <div style="margin: 32px 0;">
                                <a href="${inviteUrl}" style="background-color: #0F172A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept Invitation</a>
                            </div>
                            <p style="color: #64748B; font-size: 14px;">This link expires in 7 days. If you did not expect this invitation, you can safely ignore this email.</p>
                        </div>
                    `
                }, `INVITE_EMAIL_RESEND_${newInvite.id}`, {}, client);

                await writeAuditLog(client, admin.id, 'INVITE_RESENT', 'USER', params.id, { old_status: user.login_status }, { invite_id: newInvite.id, email: user.email }, 'UI_ADMIN');
                await emitSystemEvent({ event_type: 'INVITE_RESENT', entity_type: 'USER', entity_id: params.id, user_id: admin.id, payload: { email: user.email } }, client);

            } else {
                // ADD_EMAIL_ONLY or SEND_INVITE
                // Must be NO_LOGIN
                if (user.login_status === 'ACTIVE' && user.password_hash) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ error: 'User already has an active login. Cannot re-activate.' }, { status: 400 });
                }

                if (!email) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ error: 'Email is required for ADD_EMAIL_ONLY and SEND_INVITE actions' }, { status: 400 });
                }

                const normalizedEmail = email.trim().toLowerCase();

                // Check email uniqueness (exclude current user)
                const { rows: emailCheck } = await client.query(
                    'SELECT id, first_name, last_name FROM users WHERE LOWER(email) = $1 AND id != $2',
                    [normalizedEmail, params.id]
                );
                if (emailCheck.length > 0) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({
                        error: `Email already in use by ${emailCheck[0].first_name} ${emailCheck[0].last_name}`,
                        conflict_user_id: emailCheck[0].id
                    }, { status: 409 });
                }

                // Update email
                await client.query('UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2', [normalizedEmail, params.id]);

                // Update role if provided
                if (role) {
                    const validRoles = ['AGENT', 'MANAGER', 'OPS', 'ADMIN', 'RECRUITER'];
                    if (validRoles.includes(role)) {
                        await client.query('UPDATE users SET role = $1 WHERE id = $2', [role, params.id]);
                    }
                }

                // Default manager rule for Meta Coast internal agents
                const { rows: [orgInfo] } = await client.query(`
                    SELECT om.id as mem_id, om.reports_to_user_id, o.org_type
                    FROM organization_memberships om
                    JOIN organizations o ON o.id = om.organization_id
                    WHERE om.user_id = $1 AND om.is_primary = true AND om.is_active = true
                `, [params.id]);

                if (orgInfo && orgInfo.org_type === 'MASTER_AGENCY' && !orgInfo.reports_to_user_id) {
                    await client.query(
                        'UPDATE organization_memberships SET reports_to_user_id = $1, updated_at = NOW() WHERE id = $2',
                        [ADMIN_HOUSE_ID, orgInfo.mem_id]
                    );
                }

                // Update reports_to if explicitly provided
                if (reports_to_user_id && orgInfo) {
                    await client.query(
                        'UPDATE organization_memberships SET reports_to_user_id = $1, updated_at = NOW() WHERE id = $2',
                        [reports_to_user_id, orgInfo.mem_id]
                    );
                }

                // Add additional aliases
                if (additional_aliases && Array.isArray(additional_aliases) && orgInfo) {
                    for (const alias of additional_aliases) {
                        const trimmedAlias = alias.trim();
                        if (!trimmedAlias) continue;
                        // Check if alias already exists
                        const { rowCount } = await client.query(
                            'SELECT 1 FROM agent_dialer_aliases WHERE alias_name = $1',
                            [trimmedAlias]
                        );
                        if (!rowCount) {
                            const { rows: [orgMem] } = await client.query(
                                'SELECT organization_id FROM organization_memberships WHERE user_id = $1 AND is_primary = true AND is_active = true',
                                [params.id]
                            );
                            await client.query(`
                                INSERT INTO agent_dialer_aliases (user_id, organization_id, source_system, alias_name, is_active, created_by_user_id)
                                VALUES ($1, $2, 'ADMIN_ADDED', $3, true, $4)
                            `, [params.id, orgMem?.organization_id, trimmedAlias, admin.id]);
                        }
                    }
                }

                await emitSystemEvent({ event_type: 'USER_EMAIL_ATTACHED', entity_type: 'USER', entity_id: params.id, user_id: admin.id, payload: { email: normalizedEmail, action } }, client);

                if (action === 'SEND_INVITE') {
                    // Create invite
                    const rawToken = crypto.randomBytes(32).toString('hex');
                    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

                    const orgId = orgInfo ? (await client.query('SELECT organization_id FROM organization_memberships WHERE id = $1', [orgInfo.mem_id])).rows[0]?.organization_id : null;
                    const invitedRole = orgInfo ? (await client.query('SELECT membership_role FROM organization_memberships WHERE id = $1', [orgInfo.mem_id])).rows[0]?.membership_role || 'ORG_AGENT' : 'ORG_AGENT';
                    const reportsTo = orgInfo?.reports_to_user_id || ADMIN_HOUSE_ID;

                    const { rows: [newInvite] } = await client.query(`
                        INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, reports_to_user_id, invite_token_hash, expires_at)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() + INTERVAL '7 days')
                        RETURNING id
                    `, [orgId, normalizedEmail, user.first_name, user.last_name, invitedRole, admin.id, reportsTo, tokenHash]);
                    inviteId = newInvite.id;

                    // Update user login_status
                    await client.query(
                        'UPDATE users SET login_status = $1, invited_at = NOW(), invited_by_user_id = $2 WHERE id = $3',
                        ['INVITE_PENDING', admin.id, params.id]
                    );

                    // Build invite URL
                    const protocol = req.headers.get('x-forwarded-proto') || 'http';
                    const host = req.headers.get('host');
                    inviteUrl = `${protocol}://${host}/invites/accept?token=${rawToken}`;

                    // Queue email
                    const { JobQueueService } = await import('@/lib/services/job-queue.service');
                    await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                        type: 'ONBOARDING',
                        to: normalizedEmail,
                        subject: `You've been invited to join Meta Coast Financial CRM`,
                        text: `Hi ${user.first_name}, click here to set up your account: ${inviteUrl}`,
                        html: `
                            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                                <h2 style="color: #0F172A;">Join Meta Coast Financial CRM</h2>
                                <p>Hi ${user.first_name},</p>
                                <p>You have been invited to join the Meta Coast CRM platform. Click the button below to set up your password and access your account:</p>
                                <div style="margin: 32px 0;">
                                    <a href="${inviteUrl}" style="background-color: #0F172A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept Invitation</a>
                                </div>
                                <p style="color: #64748B; font-size: 14px;">This link expires in 7 days. If you did not expect this invitation, you can safely ignore this email.</p>
                            </div>
                        `
                    }, `INVITE_EMAIL_${newInvite.id}`, {}, client);

                    await writeAuditLog(client, admin.id, 'INVITE_SENT', 'USER', params.id, { login_status: user.login_status }, { invite_id: newInvite.id, email: normalizedEmail }, 'UI_ADMIN');
                    await emitSystemEvent({ event_type: 'INVITE_SENT', entity_type: 'USER', entity_id: params.id, user_id: admin.id, payload: { email: normalizedEmail, invite_id: newInvite.id } }, client);
                } else {
                    // ADD_EMAIL_ONLY - login_status stays NO_LOGIN
                    await writeAuditLog(client, admin.id, 'EMAIL_ATTACHED', 'USER', params.id, { old_email: user.email }, { new_email: normalizedEmail }, 'UI_ADMIN');
                }
            }

            await client.query('COMMIT');

            // Fetch updated user for response
            const { rows: [updated] } = await pool.query(`
                SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.status, u.login_status,
                       u.invited_at, u.invited_by_user_id,
                       om.membership_role as org_membership_role,
                       o.name as org_name,
                       om.reports_to_user_id
                FROM users u
                LEFT JOIN organization_memberships om ON om.user_id = u.id AND om.is_primary = true AND om.is_active = true
                LEFT JOIN organizations o ON o.id = om.organization_id
                WHERE u.id = $1
            `, [params.id]);

            return NextResponse.json({
                success: true,
                action,
                user: updated,
                invite_url: inviteUrl,
                invite_id: inviteId
            });
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
