import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { emitSystemEvent } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const body = await req.json();
        const { new_membership_role, reports_to_user_id, reassignment_user_id } = body;
        const targetUserId = params.id;

        if (new_membership_role !== 'ORG_MANAGER' && new_membership_role !== 'ORG_AGENT' && new_membership_role !== 'ORG_ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Invalid membership role' } }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { rows: verify } = await client.query(`
                SELECT u.id, om.membership_role, om.organization_id 
                FROM users u
                JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                WHERE u.id = $1 AND om.organization_id = $2 AND om.is_active = true
            `, [targetUserId, user.organization_id]);

            if (!verify.length) {
                throw new Error("Target active user not found in your organization.");
            }

            const targetUser = verify[0];

            if (targetUser.membership_role === 'ORG_OWNER' && user.id !== targetUser.id && user.role !== 'ADMIN') {
                return NextResponse.json({ ok: false, error: { message: 'Cannot demote an organization owner.' } }, { status: 403 });
            }

            if (targetUser.membership_role === new_membership_role) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'User is already in this role' } }, { status: 400 });
            }

            if (new_membership_role === 'ORG_AGENT' && targetUser.membership_role === 'ORG_MANAGER') {
                // Demotion: ORG_MANAGER -> ORG_AGENT
                const { rows: reports } = await client.query(`
                    SELECT id FROM organization_memberships 
                    WHERE reports_to_user_id = $1 AND is_active = true AND organization_id = $2
                `, [targetUserId, user.organization_id]);

                if (reports.length > 0) {
                    if (!reassignment_user_id) {
                        return NextResponse.json({ 
                            ok: false, 
                            error: { message: 'This manager has active direct reports. Reassign agents before demoting this manager.', code: 'REQUIRES_REASSIGNMENT' } 
                        }, { status: 422 });
                    } else {
                        // Validate new_manager_id
                        const { rows: newMgr } = await client.query(`
                            SELECT u.id FROM users u
                            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
                            WHERE u.id = $1 AND om.organization_id = $2 AND om.is_active = true AND (om.membership_role = 'ORG_MANAGER' OR om.membership_role = 'ORG_OWNER')
                        `, [reassignment_user_id, targetUser.organization_id]);
                        
                        if (!newMgr.length || newMgr[0].id === targetUserId) {
                            return NextResponse.json({ ok: false, error: { message: 'Invalid replacement manager.' } }, { status: 400 });
                        }
                        
                        // Reassign
                        await client.query(`
                            UPDATE organization_memberships 
                            SET reports_to_user_id = $1 
                            WHERE reports_to_user_id = $2 AND is_active = true AND organization_id = $3
                        `, [reassignment_user_id, targetUserId, user.organization_id]);

                        await emitSystemEvent({
                            event_type: 'MANAGER_REASSIGNED',
                            entity_type: 'ORGANIZATION',
                            entity_id: targetUser.organization_id,
                            user_id: user.id,
                            payload: { from_manager_id: targetUserId, to_manager_id: reassignment_user_id, count: reports.length }
                        }, client);
                    }
                }

                // End MANAGER and MANAGER_OVERRIDE rules
                await client.query(`
                    UPDATE organization_user_comp_rules
                    SET effective_end_date = CURRENT_DATE
                    WHERE user_id = $1 AND organization_id = $2 AND effective_end_date IS NULL AND payout_role IN ('MANAGER', 'MANAGER_OVERRIDE')
                `, [targetUserId, targetUser.organization_id]);

                // Update to Agent
                await client.query(`
                    UPDATE organization_memberships 
                    SET membership_role = 'ORG_AGENT', reports_to_user_id = $1
                    WHERE user_id = $2 AND organization_id = $3
                `, [reports_to_user_id || null, targetUserId, targetUser.organization_id]);

            } else if ((new_membership_role === 'ORG_MANAGER' || new_membership_role === 'ORG_ADMIN') && targetUser.membership_role === 'ORG_AGENT') {
                // Promotion: ORG_AGENT -> ORG_MANAGER
                // End active AGENT comp rules
                await client.query(`
                    UPDATE organization_user_comp_rules
                    SET effective_end_date = CURRENT_DATE
                    WHERE user_id = $1 AND organization_id = $2 AND effective_end_date IS NULL AND payout_role = 'AGENT'
                `, [targetUserId, targetUser.organization_id]);

                // Update to Manager (clear reports_to_user_id)
                await client.query(`
                    UPDATE organization_memberships 
                    SET membership_role = $1, reports_to_user_id = NULL
                    WHERE user_id = $2 AND organization_id = $3
                `, [new_membership_role, targetUserId, targetUser.organization_id]);
            } else {
                 // Simple role change with no specific demotion rules (e.g. ORG_ADMIN <-> ORG_MANAGER)
                 await client.query(`
                    UPDATE organization_memberships 
                    SET membership_role = $1
                    WHERE user_id = $2 AND organization_id = $3
                `, [new_membership_role, targetUserId, targetUser.organization_id]);
            }

            await client.query('COMMIT');
            return NextResponse.json({ ok: true });
        } catch (e: any) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
