import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { emitNotification } from '@/lib/services/notification.service';
import { emitSystemEvent } from '@/lib/services/event.service';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_OWNER') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { action } = body; // 'DISABLE', 'ENABLE', 'RESET_PASSWORD'
        const targetUserId = params.id;

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Verify target user is in the org
            const { rows: verify } = await client.query(`
                SELECT u.id, u.email FROM users u
                JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                WHERE u.id = $1 AND om.organization_id = $2
            `, [targetUserId, user.organization_id]);

            if (!verify.length) {
                throw new Error("Target user not found or not in your organization.");
            }

            if (action === 'DISABLE') {
                await client.query(`UPDATE users SET status = 'INACTIVE' WHERE id = $1`, [targetUserId]);
                await emitSystemEvent({
                    event_type: 'USER_DISABLED',
                    entity_type: 'USER',
                    entity_id: targetUserId,
                    user_id: user.id
                }, client);
            } else if (action === 'ENABLE') {
                await client.query(`UPDATE users SET status = 'ACTIVE' WHERE id = $1`, [targetUserId]);
                await emitSystemEvent({
                    event_type: 'USER_REACTIVATED',
                    entity_type: 'USER',
                    entity_id: targetUserId,
                    user_id: user.id
                }, client);
            } else if (action === 'RESET_PASSWORD') {
                // Generates a temp password and sends an email. (Using a dummy temp password logic for Phase 14)
                // In a real flow, you would hash this and save it, then send email.
                // For this proof of concept, we just emit an event to simulate the trigger.
                await emitNotification({
                    user_id: targetUserId,
                    type: 'SYSTEM',
                    title: 'Password Reset Triggered',
                    message: 'Your agency administrator triggered a password reset for your account. Please check your email.',
                }, client);
            } else {
                throw new Error('Invalid action');
            }

            await client.query('COMMIT');
            return NextResponse.json({ ok: true, message: `Action ${action} successful` });
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
