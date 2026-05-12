import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

function isValidUUID(uuid: string) {
    const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return regex.test(uuid);
}

async function isDownline(managerId: string, targetUserId: string, organizationId: string): Promise<boolean> {
    const res = await pool.query(`
        WITH RECURSIVE downline AS (
            SELECT user_id FROM organization_memberships WHERE user_id = $1 AND organization_id = $2 AND is_active = true
            UNION ALL
            SELECT m.user_id FROM organization_memberships m
            INNER JOIN downline d ON m.reports_to_user_id = d.user_id
            WHERE m.organization_id = $2 AND m.is_active = true
        )
        SELECT EXISTS(SELECT 1 FROM downline WHERE user_id = $3) as "isDownline";
    `, [managerId, organizationId, targetUserId]);
    return res.rows[0]?.isDownline || false;
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string, userId: string, ruleId: string } }) {
    try {
        const { id: orgId, userId: targetUserId, ruleId } = params;
        if (!isValidUUID(orgId) || !isValidUUID(targetUserId) || !isValidUUID(ruleId)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const user = await requireUser();
        
        // 1. Parse body for metadata if available
        let body: any = {};
        try {
            if (request.body) {
                body = await request.json();
            }
        } catch(e) {}

        // 2. Authorization
        let canMutate = false;
        let deniedReason = 'Insufficient permissions';
        let managerOverrideEnabled = false;
        let managerCanEditAgentComp = false;
        let isDownlineResult = false;
        let targetMembershipRole = null;

        if (user.role === 'ADMIN') {
            canMutate = true;
        } else if (user.role === 'OPS') {
            deniedReason = 'OPS cannot mutate compensation rules';
        } else {
            // Organization-level checks
            if (user.organization_id !== orgId) {
                deniedReason = 'Cannot mutate users outside your organization';
            } else if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN') {
                canMutate = true;
            } else if (user.membership_role === 'ORG_MANAGER') {
                const flagsRes = await pool.query(`
                    SELECT o.manager_comp_override_enabled, m.can_edit_agent_comp 
                    FROM organizations o 
                    JOIN organization_memberships m ON m.organization_id = o.id 
                    WHERE o.id = $1 AND m.user_id = $2 AND m.is_active = true
                `, [orgId, user.id]);
                managerOverrideEnabled = flagsRes.rows[0]?.manager_comp_override_enabled || false;
                managerCanEditAgentComp = flagsRes.rows[0]?.can_edit_agent_comp || false;

                if (!managerOverrideEnabled || !managerCanEditAgentComp) {
                    deniedReason = 'Manager override is not enabled or not authorized for this manager';
                } else {
                    isDownlineResult = await isDownline(user.id, targetUserId, orgId);
                    if (!isDownlineResult) {
                        deniedReason = 'Target user is not in the manager\'s recursive downline';
                    } else {
                        const tMemRes = await pool.query(`SELECT membership_role FROM organization_memberships WHERE organization_id = $1 AND user_id = $2 AND is_active = true LIMIT 1`, [orgId, targetUserId]);
                        targetMembershipRole = tMemRes.rows[0]?.membership_role;
                        if (targetMembershipRole !== 'ORG_AGENT' && targetMembershipRole !== 'PRODUCER' && targetMembershipRole !== 'AGENT') {
                            deniedReason = 'Managers can only edit compensation for agents/producers';
                        } else {
                            canMutate = true;
                        }
                    }
                }
            } else if (user.membership_role === 'ORG_AGENT') {
                deniedReason = 'Agents cannot mutate compensation rules';
            }
        }

        if (!canMutate) {
            await writeAuditLog(
                null, user.id, 'COMP_RULE_MUTATION_DENIED', 'COMP_RULE', targetUserId,
                null, null, 'UI_ADMIN', user.role, orgId, targetUserId, deniedReason,
                { method: 'DELETE', route: '/api/admin/agencies/[id]/users/[userId]/comp/[ruleId]', phase44_run_id: body.phase44_run_id, phase45_run_id: body.phase45_run_id, effective_role: user.membership_role || user.role, manager_override_enabled: managerOverrideEnabled, can_edit_agent_comp: managerCanEditAgentComp, is_downline: isDownlineResult, target_membership_role: targetMembershipRole }
            );
            return NextResponse.json({ ok: false, error: { message: deniedReason, code: 'FORBIDDEN' } }, { status: 403 });
        }

        // 3. Update DB (Soft Delete)
        const updateRes = await pool.query(`
            UPDATE organization_user_comp_rules
            SET effective_end_date = GREATEST(effective_start_date, NOW())
            WHERE id = $1 AND organization_id = $2 AND user_id = $3
            RETURNING *
        `, [ruleId, orgId, targetUserId]);

        if (updateRes.rowCount === 0) {
            return NextResponse.json({ ok: false, error: { message: 'Rule not found', code: 'NOT_FOUND' } }, { status: 404 });
        }

        const updatedRule = updateRes.rows[0];

        // 4. Audit Logging
        await writeAuditLog(
            null, user.id, 'COMP_RULE_DEACTIVATED', 'COMP_RULE', updatedRule.id,
            null, updatedRule, 'UI_ADMIN', user.role, orgId, targetUserId, null,
            { method: 'DELETE', route: '/api/admin/agencies/[id]/users/[userId]/comp/[ruleId]', phase44_run_id: body.phase44_run_id, phase45_run_id: body.phase45_run_id, effective_role: user.membership_role || user.role, manager_override_enabled: managerOverrideEnabled, can_edit_agent_comp: managerCanEditAgentComp, is_downline: isDownlineResult, target_membership_role: targetMembershipRole }
        );

        return NextResponse.json({ ok: true, rule: updatedRule });

    } catch (e: any) {
        console.error('DELETE User Comp error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
