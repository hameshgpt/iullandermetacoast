import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { CreateInviteSchema } from '@/lib/validators/agency-invites';
import crypto from 'crypto';
import { sendOnboardingEmail } from '@/lib/services/email.service';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        const body = await request.json();

        // Determine which organization this invite is for.
        // Global ADMIN/OPS can pass target_organization_id to invite for any agency.
        // Org owners/admins use their own organization_id.
        const isGlobalAdmin = user.role === 'ADMIN' || user.role === 'OPS';
        const targetOrgId = (isGlobalAdmin && body.organization_id) ? body.organization_id : user.organization_id;

        if (!targetOrgId) {
            return NextResponse.json({ ok: false, error: { message: 'No target organization specified. Provide organization_id or have a primary org.', code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Permission check: global ADMIN/OPS can always invite.
        // Otherwise, user must be ORG_OWNER or ORG_ADMIN of their own org.
        if (!isGlobalAdmin) {
            if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
                return NextResponse.json({ ok: false, error: { message: 'Insufficient organization permissions', code: 'FORBIDDEN' } }, { status: 403 });
            }
        }

        const parsed = CreateInviteSchema.safeParse(body);
        if (!parsed.success) {
            // Return field-level errors for better UX
            const fieldErrors = parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
            return NextResponse.json({ ok: false, error: { message: fieldErrors || 'Invalid input', details: parsed.error.issues } }, { status: 400 });
        }
        
        const data = parsed.data;
        const normalizedEmail = data.email.trim().toLowerCase();

        // Generate secure token
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Check if user already exists in the system
            const { rows: existingUser } = await client.query('SELECT id, status, is_active FROM users WHERE email = $1', [normalizedEmail]);
            if (existingUser.length > 0) {
                await client.query('ROLLBACK');
                if (existingUser[0].is_active) {
                    return NextResponse.json({ ok: false, error: { message: 'An active user with this email already exists.', code: 'USER_ACTIVE_EXISTS' } }, { status: 409 });
                } else {
                    return NextResponse.json({ ok: false, error: { message: 'A disabled user with this email already exists. Reactivate this user?', code: 'USER_DISABLED_EXISTS' } }, { status: 409 });
                }
            }

            // Reports-to validation if provided
            if (data.reports_to_user_id) {
                const { rowCount } = await client.query(
                    'SELECT 1 FROM organization_memberships WHERE user_id = $1 AND organization_id = $2 AND is_active = true',
                    [data.reports_to_user_id, targetOrgId]
                );
                if (!rowCount) {
                    throw new Error('Reports_to user is not an active member of this organization.');
                }
            }

            // Insert invite
            // Using 7 days expiration
            const { rows: inviteRows } = await client.query(`
                INSERT INTO agency_invites (organization_id, email, first_name, last_name, invited_role, invited_by_user_id, reports_to_user_id, invite_token_hash, expires_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW() + INTERVAL '7 days')
                RETURNING id
            `, [
                targetOrgId, normalizedEmail, data.first_name, data.last_name, 
                data.invited_role, user.id, data.reports_to_user_id || null, tokenHash
            ]);

            await writeAuditLog(client, user.id, 'INVITE_CREATED', 'USER', inviteRows[0].id, null, { email: normalizedEmail, role: data.invited_role, organization_id: targetOrgId }, 'UI_ADMIN');

            // Generate full URL
            const protocol = request.headers.get('x-forwarded-proto') || 'http';
            const host = request.headers.get('host');
            const inviteUrl = `${protocol}://${host}/invites/accept?token=${rawToken}`;

            // Dispatch onboarding email
            const { JobQueueService } = await import('@/lib/services/job-queue.service');
            await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                type: 'ONBOARDING',
                to: normalizedEmail,
                subject: `You've been invited to join Meta Coast Financial CRM`,
                text: `You have been invited to join as a ${data.invited_role.replace('ORG_', '')}. Click here to accept: ${inviteUrl}`,
                html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2 style="color: #0F172A;">Join Your Agency on Meta Coast</h2>
                        <p>Hi ${data.first_name},</p>
                        <p>You have been invited to join your agency team on the Meta Coast CRM platform as a <strong>${data.invited_role.replace('ORG_', '')}</strong>.</p>
                        <p>Click the button below to set up your account and password:</p>
                        <div style="margin: 32px 0;">
                            <a href="${inviteUrl}" style="background-color: #0F172A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept Invitation</a>
                        </div>
                        <p style="color: #64748B; font-size: 14px;">If you did not expect this invitation, you can safely ignore this email.</p>
                    </div>
                `
            }, `INVITE_EMAIL_${inviteRows[0].id}`, {}, client);

            await client.query('COMMIT');

            return NextResponse.json({ ok: true, inviteUrl });
        } catch (e: any) {
            await client.query('ROLLBACK');
            if (e.code === '23505' && e.constraint === 'idx_agency_invites_unique_pending') {
                 return NextResponse.json({ ok: false, error: { message: 'A pending invite already exists for this email and role.', code: 'CONFLICT' } }, { status: 409 });
            }
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Agency invite POST error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
