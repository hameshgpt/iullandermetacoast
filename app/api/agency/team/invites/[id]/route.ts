import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import crypto from 'crypto';
import { sendOnboardingEmail } from '@/lib/services/email.service';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        if (!user.organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'User has no primary organization', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient organization permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const action = body.action; // 'REVOKE' or 'RESEND'
        
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Verify invite belongs to this org
            const { rows } = await client.query('SELECT status, email FROM agency_invites WHERE id = $1 AND organization_id = $2 FOR UPDATE', [params.id, user.organization_id]);
            if (!rows.length) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'Invite not found', code: 'NOT_FOUND' } }, { status: 404 });
            }

            const invite = rows[0];

            if (action === 'REVOKE') {
                if (invite.status !== 'PENDING') {
                    throw new Error('Can only revoke pending invites');
                }
                await client.query('UPDATE agency_invites SET status = $1, updated_at = NOW() WHERE id = $2', ['REVOKED', params.id]);
                await writeAuditLog(client, user.id, 'INVITE_REVOKED', 'AGENCY_INVITE', params.id, invite, { status: 'REVOKED' }, 'UI_ADMIN');
                await client.query('COMMIT');
                return NextResponse.json({ ok: true });
            } 
            else if (action === 'RESEND') {
                if (invite.status !== 'PENDING' && invite.status !== 'EXPIRED') {
                    throw new Error('Can only resend pending or expired invites');
                }
                
                const rawToken = crypto.randomBytes(32).toString('hex');
                const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

                await client.query(
                    "UPDATE agency_invites SET invite_token_hash = $1, expires_at = NOW() + INTERVAL '7 days', status = 'PENDING', updated_at = NOW() WHERE id = $2", 
                    [tokenHash, params.id]
                );
                await writeAuditLog(client, user.id, 'INVITE_RESENT', 'AGENCY_INVITE', params.id, invite, { status: 'PENDING' }, 'UI_ADMIN');
                await client.query('COMMIT');

                const protocol = request.headers.get('x-forwarded-proto') || 'http';
                const host = request.headers.get('host');
                const inviteUrl = `${protocol}://${host}/invites/accept?token=${rawToken}`;

                const { JobQueueService } = await import('@/lib/services/job-queue.service');
                await JobQueueService.enqueueUniqueJob('SEND_EMAIL', {
                    type: 'ONBOARDING',
                    to: invite.email,
                    subject: `Reminder: You've been invited to join Meta Coast Financial CRM`,
                    text: `You have been invited to join the Meta Coast CRM platform. Click here to accept: ${inviteUrl}`,
                    html: `
                        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                            <h2 style="color: #0F172A;">Join Your Agency on Meta Coast</h2>
                            <p>This is a reminder that you have been invited to join your agency team on the Meta Coast CRM platform.</p>
                            <p>Click the button below to set up your account and password:</p>
                            <div style="margin: 32px 0;">
                                <a href="${inviteUrl}" style="background-color: #0F172A; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept Invitation</a>
                            </div>
                            <p style="color: #64748B; font-size: 14px;">If you did not expect this invitation, you can safely ignore this email.</p>
                        </div>
                    `
                }, `INVITE_EMAIL_${params.id}_${tokenHash}`, {}, client);

                return NextResponse.json({ ok: true });
            } 
            else {
                throw new Error('Invalid action');
            }

        } catch (e: any) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Agency invite PATCH error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
