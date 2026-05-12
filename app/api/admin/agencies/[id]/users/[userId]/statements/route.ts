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

export async function GET(request: NextRequest, { params }: { params: { id: string, userId: string } }) {
    try {
        const orgId = params.id;
        const targetUserId = params.userId;
        if (!isValidUUID(orgId) || !isValidUUID(targetUserId)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const user = await requireUser();
        
        // Authorization
        let canRead = false;
        let isDownlineResult = false;
        
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            canRead = true;
        } else if (user.organization_id === orgId) {
            if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN') {
                canRead = true;
            } else if (user.membership_role === 'ORG_MANAGER') {
                if (user.id === targetUserId) {
                    canRead = true;
                } else {
                    isDownlineResult = await isDownline(user.id, targetUserId, orgId);
                    if (isDownlineResult) {
                        canRead = true;
                    }
                }
            } else if (user.membership_role === 'ORG_AGENT' || user.membership_role === 'PRODUCER' || user.membership_role === 'AGENT') {
                if (user.id === targetUserId) {
                    canRead = true;
                }
            }
        }

        if (!canRead) {
            await writeAuditLog(
                pool, user.id, 'STATEMENT_ACCESS_DENIED', 'USER', targetUserId,
                null, null, 'UI_ADMIN', user.role, orgId, targetUserId, 'Insufficient permissions',
                { method: 'GET', route: '/api/admin/agencies/[id]/users/[userId]/statements', effective_role: user.membership_role || user.role, is_downline: isDownlineResult }
            );
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Read statements for the specific user
        const res = await pool.query(`
            SELECT statement_period, period_start, period_end,
                   SUM(amount) FILTER (WHERE entry_type = 'AGENT_PAYOUT') as agent_payout,
                   SUM(amount) FILTER (WHERE entry_type = 'MANAGER_OVERRIDE') as manager_override,
                   SUM(amount) FILTER (WHERE entry_type = 'CHARGEBACK_DEBIT') as chargeback_debit,
                   SUM(amount) FILTER (WHERE entry_type = 'RECOVERY_CREDIT') as recovery_credit
            FROM commission_ledger_entries
            WHERE organization_id = $1 AND payee_user_id = $2
            GROUP BY statement_period, period_start, period_end
            ORDER BY statement_period DESC
        `, [orgId, targetUserId]);

        return NextResponse.json({ ok: true, statements: res.rows });

    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ ok: false, error: { message: e.message || 'Internal error', code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
