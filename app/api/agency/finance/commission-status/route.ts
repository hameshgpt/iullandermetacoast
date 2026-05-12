import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        const membershipRoleStr = ((user as any).membership_role || '').toUpperCase();

        let whereClause = '';
        if (['ORG_OWNER', 'ORG_ADMIN'].includes(userRoleStr) || ['ORG_OWNER', 'ORG_ADMIN'].includes(membershipRoleStr)) {
            whereClause = `pc.organization_id = (SELECT organization_id FROM users WHERE id = $1)`;
        } else if (['ORG_MANAGER', 'MANAGER'].includes(userRoleStr) || ['ORG_MANAGER', 'MANAGER'].includes(membershipRoleStr)) {
            whereClause = `pc.agent_id IN (SELECT user_id FROM organization_memberships WHERE reports_to_user_id = $1)`;
        } else {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const res = await pool.query(`
            SELECT pc.id, pc.commission_status, pc.commission_status_updated_at,
                   c.name as carrier_name, p.policy_number, u.first_name as agent_first_name, u.last_name as agent_last_name
            FROM policy_commissions pc
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON pc.agent_id = u.id
            WHERE ${whereClause}
            ORDER BY pc.commission_status_updated_at DESC NULLS LAST
            LIMIT 50
        `, [user.id]);

        return NextResponse.json({ ok: true, data: res.rows });
    } catch (e: any) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}