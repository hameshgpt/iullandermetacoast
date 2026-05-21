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
                SELECT u.id, u.email, om.membership_role FROM users u
                JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                WHERE u.id = $1 AND om.organization_id = $2
            `, [targetUserId, user.organization_id]);

            if (!verify.length) {
                throw new Error("Target user not found or not in your organization.");
            }
            
            const targetUser = verify[0];
            
            if (action === 'DISABLE' || action === 'REMOVE_FROM_AGENCY') {
                if (targetUser.membership_role === 'ORG_OWNER' && user.id === targetUser.id) {
                    return NextResponse.json({ ok: false, error: { message: 'You cannot disable yourself.' } }, { status: 403 });
                }
                if (targetUser.membership_role === 'ORG_OWNER' && user.id !== targetUser.id && user.membership_role !== 'ORG_ADMIN') {
                    // Assuming only Master Admin (who isn't using this endpoint directly) or maybe ORG_ADMIN can remove ORG_OWNER
                    return NextResponse.json({ ok: false, error: { message: 'Cannot remove another owner without master admin.' } }, { status: 403 });
                }

                // Check direct reports
                const { rows: reports } = await client.query(`
                    SELECT id FROM organization_memberships 
                    WHERE reports_to_user_id = $1 AND is_active = true AND organization_id = $2
                `, [targetUserId, user.organization_id]);

                if (reports.length > 0) {
                    if (!body.new_manager_id) {
                        return NextResponse.json({ 
                            ok: false, 
                            error: { message: 'This manager has active direct reports. Reassign agents before removing this manager.', code: 'REQUIRES_REASSIGNMENT' } 
                        }, { status: 422 });
                    } else {
                        // Validate new_manager_id
                        const { rows: newMgr } = await client.query(`
                            SELECT u.id FROM users u
                            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                            WHERE u.id = $1 AND om.organization_id = $2 AND om.is_active = true AND (om.membership_role = 'ORG_MANAGER' OR om.membership_role = 'ORG_OWNER')
                        `, [body.new_manager_id, user.organization_id]);
                        if (!newMgr.length) {
                            return NextResponse.json({ ok: false, error: { message: 'Invalid replacement manager.' } }, { status: 400 });
                        }
                        
                        await client.query(`
                            UPDATE organization_memberships 
                            SET reports_to_user_id = $1 
                            WHERE reports_to_user_id = $2 AND is_active = true AND organization_id = $3
                        `, [body.new_manager_id, targetUserId, user.organization_id]);
                    }
                }
                
                await client.query(`
                    UPDATE organization_user_comp_rules
                    SET effective_end_date = CURRENT_DATE
                    WHERE user_id = $1 AND organization_id = $2 AND effective_end_date IS NULL
                `, [targetUserId, user.organization_id]);

                if (action === 'DISABLE') {
                    await client.query(`UPDATE users SET status = 'SUSPENDED', is_active = false, session_version = session_version + 1 WHERE id = $1`, [targetUserId]);
                    await client.query(`UPDATE organization_memberships SET is_active = false WHERE user_id = $1`, [targetUserId]);
                    await emitSystemEvent({
                        event_type: 'USER_DISABLED',
                        entity_type: 'USER',
                        entity_id: targetUserId,
                        user_id: user.id
                    }, client);
                } else {
                    // REMOVE_FROM_AGENCY
                    await client.query(`UPDATE organization_memberships SET is_active = false WHERE user_id = $1 AND organization_id = $2`, [targetUserId, user.organization_id]);
                    await emitSystemEvent({
                        event_type: 'USER_REMOVED_FROM_ORG',
                        entity_type: 'ORGANIZATION',
                        entity_id: user.organization_id as string,
                        user_id: user.id,
                        payload: { removed_user_id: targetUserId }
                    }, client);
                }
            } else if (action === 'ENABLE') {
                await client.query(`UPDATE users SET status = 'ACTIVE', is_active = true WHERE id = $1`, [targetUserId]);
                await client.query(`UPDATE organization_memberships SET is_active = true WHERE user_id = $1 AND organization_id = $2`, [targetUserId, user.organization_id]);
                await emitSystemEvent({
                    event_type: 'USER_REACTIVATED',
                    entity_type: 'USER',
                    entity_id: targetUserId,
                    user_id: user.id
                }, client);
            } else if (action === 'REASSIGN_DIRECT_REPORTS') {
                if (!body.new_manager_id) return NextResponse.json({ ok: false, error: { message: 'Missing new_manager_id' } }, { status: 400 });
                const { rows: newMgr } = await client.query(`
                    SELECT u.id FROM users u
                    JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                    WHERE u.id = $1 AND om.organization_id = $2 AND om.is_active = true AND (om.membership_role = 'ORG_MANAGER' OR om.membership_role = 'ORG_OWNER')
                `, [body.new_manager_id, user.organization_id]);
                if (!newMgr.length) {
                    return NextResponse.json({ ok: false, error: { message: 'Invalid manager to assign to.' } }, { status: 400 });
                }
                await client.query(`
                    UPDATE organization_memberships 
                    SET reports_to_user_id = $1 
                    WHERE reports_to_user_id = $2 AND is_active = true AND organization_id = $3
                `, [body.new_manager_id, targetUserId, user.organization_id]);
                await emitSystemEvent({
                    event_type: 'MANAGER_REASSIGNED',
                    entity_type: 'ORGANIZATION',
                    entity_id: user.organization_id as string,
                    user_id: user.id,
                    payload: { from_manager_id: targetUserId, to_manager_id: body.new_manager_id }
                }, client);
            } else if (action === 'REVOKE_SESSIONS') {
                await client.query(`UPDATE users SET session_version = session_version + 1 WHERE id = $1`, [targetUserId]);
                await emitSystemEvent({
                    event_type: 'USER_SESSIONS_REVOKED',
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
