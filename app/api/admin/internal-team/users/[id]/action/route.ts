import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { emitSystemEvent } from '@/lib/services/event.service';
import { emitNotification } from '@/lib/services/notification.service';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN' && admin.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const body = await request.json();
        const { action, new_manager_id } = body;
        const targetUserId = params.id;

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { rows: verify } = await client.query(`
                SELECT u.id, u.email, u.role, om.membership_role, om.organization_id 
                FROM users u
                JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                JOIN organizations o ON o.id = om.organization_id
                WHERE u.id = $1 AND o.org_type = 'MASTER_AGENCY' AND om.is_active = true
            `, [targetUserId]);

            if (!verify.length) {
                throw new Error("Target active internal user not found.");
            }

            const targetUser = verify[0];

            if (targetUser.role === 'ADMIN' || targetUser.role === 'OPS') {
                return NextResponse.json({ ok: false, error: { message: 'Cannot perform destructive actions on platform identities via this route.' } }, { status: 403 });
            }

            if (action === 'DISABLE_USER' || action === 'REMOVE_FROM_HQ') {
                // Check direct reports
                const { rows: reports } = await client.query(`
                    SELECT id FROM organization_memberships 
                    WHERE reports_to_user_id = $1 AND is_active = true
                `, [targetUserId]);

                if (reports.length > 0) {
                    if (!new_manager_id) {
                        return NextResponse.json({ 
                            ok: false, 
                            error: { message: 'This manager has active direct reports. Reassign agents before removing this manager.', code: 'REQUIRES_REASSIGNMENT' } 
                        }, { status: 422 });
                    } else {
                        // Validate new_manager_id
                        const { rows: newMgr } = await client.query(`
                            SELECT u.id FROM users u
                            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                            WHERE u.id = $1 AND om.organization_id = $2 AND om.is_active = true AND om.membership_role = 'ORG_MANAGER'
                        `, [new_manager_id, targetUser.organization_id]);
                        if (!newMgr.length) {
                            return NextResponse.json({ ok: false, error: { message: 'Invalid replacement manager.' } }, { status: 400 });
                        }
                        
                        // Reassign
                        await client.query(`
                            UPDATE organization_memberships 
                            SET reports_to_user_id = $1 
                            WHERE reports_to_user_id = $2 AND is_active = true
                        `, [new_manager_id, targetUserId]);

                        await emitSystemEvent({
                            event_type: 'MANAGER_REASSIGNED',
                            entity_type: 'ORGANIZATION',
                            entity_id: targetUser.organization_id,
                            user_id: admin.id,
                            payload: { from_manager_id: targetUserId, to_manager_id: new_manager_id, count: reports.length }
                        }, client);
                    }
                }
                
                // End comp rules explicitly matching the user in the HQ org
                await client.query(`
                    UPDATE organization_user_comp_rules
                    SET effective_end_date = CURRENT_DATE
                    WHERE user_id = $1 AND organization_id = $2 AND effective_end_date IS NULL
                `, [targetUserId, targetUser.organization_id]);

                if (action === 'DISABLE_USER') {
                    await client.query(`UPDATE users SET status = 'SUSPENDED', is_active = false, session_version = session_version + 1 WHERE id = $1`, [targetUserId]);
                    // Disable all memberships
                    await client.query(`UPDATE organization_memberships SET is_active = false WHERE user_id = $1`, [targetUserId]);
                    
                    await emitSystemEvent({
                        event_type: 'USER_DISABLED',
                        entity_type: 'USER',
                        entity_id: targetUserId,
                        user_id: admin.id
                    }, client);
                } else if (action === 'REMOVE_FROM_HQ') {
                    await client.query(`UPDATE organization_memberships SET is_active = false WHERE user_id = $1 AND organization_id = $2`, [targetUserId, targetUser.organization_id]);
                    await emitSystemEvent({
                        event_type: 'USER_REMOVED_FROM_ORG',
                        entity_type: 'ORGANIZATION',
                        entity_id: targetUser.organization_id,
                        user_id: admin.id,
                        payload: { removed_user_id: targetUserId }
                    }, client);
                }
            } else if (action === 'REASSIGN_DIRECT_REPORTS') {
                if (!new_manager_id) return NextResponse.json({ ok: false, error: { message: 'Missing new_manager_id' } }, { status: 400 });
                const { rows: newMgr } = await client.query(`
                    SELECT u.id FROM users u
                    JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                    WHERE u.id = $1 AND om.organization_id = $2 AND om.is_active = true AND om.membership_role = 'ORG_MANAGER'
                `, [new_manager_id, targetUser.organization_id]);
                if (!newMgr.length) {
                    return NextResponse.json({ ok: false, error: { message: 'Invalid manager to assign to.' } }, { status: 400 });
                }
                const { rows: updated } = await client.query(`
                    UPDATE organization_memberships 
                    SET reports_to_user_id = $1 
                    WHERE reports_to_user_id = $2 AND is_active = true
                    RETURNING id
                `, [new_manager_id, targetUserId]);
                
                await emitSystemEvent({
                    event_type: 'MANAGER_REASSIGNED',
                    entity_type: 'ORGANIZATION',
                    entity_id: targetUser.organization_id,
                    user_id: admin.id,
                    payload: { from_manager_id: targetUserId, to_manager_id: new_manager_id, count: updated.length }
                }, client);
            } else if (action === 'REVOKE_SESSIONS') {
                await client.query(`UPDATE users SET session_version = session_version + 1 WHERE id = $1`, [targetUserId]);
                await emitSystemEvent({
                    event_type: 'USER_SESSIONS_REVOKED',
                    entity_type: 'USER',
                    entity_id: targetUserId,
                    user_id: admin.id
                }, client);
            } else if (action === 'RESET_PASSWORD') {
                // Instead of temp password, emit an email or notification
                await emitNotification({
                    user_id: targetUserId,
                    type: 'SYSTEM',
                    title: 'Password Reset Triggered',
                    message: 'A system administrator triggered a password reset for your account. Please follow the instructions sent to your email.',
                }, client);
                await emitSystemEvent({
                    event_type: 'USER_PASSWORD_RESET_TRIGGERED',
                    entity_type: 'USER',
                    entity_id: targetUserId,
                    user_id: admin.id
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
