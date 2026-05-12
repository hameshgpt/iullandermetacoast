import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { AcceptInviteSchema } from '@/lib/validators/agency-invites';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const parsed = AcceptInviteSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid input', details: parsed.error.issues } }, { status: 400 });
        }
        
        const { invite_token, password } = parsed.data;
        const tokenHash = crypto.createHash('sha256').update(invite_token).digest('hex');

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { rows } = await client.query(`
                SELECT id, organization_id, email, first_name, last_name, invited_role, reports_to_user_id, status, expires_at
                FROM agency_invites
                WHERE invite_token_hash = $1
                FOR UPDATE
            `, [tokenHash]);

            if (!rows.length) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'Invalid or expired invite token', code: 'UNAUTHORIZED' } }, { status: 401 });
            }

            const invite = rows[0];

            if (invite.status !== 'PENDING') {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: `Invite has already been ${invite.status.toLowerCase()}`, code: 'UNAUTHORIZED' } }, { status: 401 });
            }

            if (new Date(invite.expires_at) < new Date()) {
                await client.query('UPDATE agency_invites SET status = $1, updated_at = NOW() WHERE id = $2', ['EXPIRED', invite.id]);
                await client.query('COMMIT');
                return NextResponse.json({ ok: false, error: { message: 'Invite has expired', code: 'UNAUTHORIZED' } }, { status: 401 });
            }

            // Verify reports_to_user_id is still valid
            if (invite.reports_to_user_id) {
                const { rowCount } = await client.query(
                    'SELECT 1 FROM organization_memberships WHERE user_id = $1 AND organization_id = $2 AND is_active = true',
                    [invite.reports_to_user_id, invite.organization_id]
                );
                if (!rowCount) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'The manager assigned to this invite is no longer active in the organization.', code: 'CONFLICT' } }, { status: 409 });
                }
            }

            // Create User
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            
            // Map ORG_MANAGER to MANAGER globally, ORG_AGENT to AGENT globally
            const globalRole = invite.invited_role === 'ORG_MANAGER' ? 'MANAGER' : 'AGENT';

            const userRes = await client.query(`
                INSERT INTO users (first_name, last_name, email, password_hash, role, organization_id)
                VALUES ($1, $2, lower($3), $4, $5, $6)
                RETURNING id
            `, [invite.first_name, invite.last_name, invite.email, hashedPassword, globalRole, invite.organization_id]);

            const newUserId = userRes.rows[0].id;

            // Create Membership
            await client.query(`
                INSERT INTO organization_memberships (organization_id, user_id, membership_role, reports_to_user_id, is_primary, is_active)
                VALUES ($1, $2, $3, $4, true, true)
            `, [invite.organization_id, newUserId, invite.invited_role, invite.reports_to_user_id || null]);

            // Mark Invite Accepted
            await client.query(`
                UPDATE agency_invites 
                SET status = 'ACCEPTED', accepted_at = NOW(), updated_at = NOW() 
                WHERE id = $1
            `, [invite.id]);

            await writeAuditLog(client, newUserId, 'INVITE_ACCEPTED', 'AGENCY_INVITE', invite.id, invite, { status: 'ACCEPTED', user_id: newUserId }, 'SYSTEM_AUTOMATION');

            await client.query('COMMIT');
            return NextResponse.json({ ok: true, userId: newUserId });
        } catch (e: any) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Invite Accept POST error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
