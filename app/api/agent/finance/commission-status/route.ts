import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        const membershipRoleStr = ((user as any).membership_role || '').toUpperCase();
        const allowedAgentRoles = ['ORG_AGENT', 'AGENT'];

        if (!allowedAgentRoles.includes(userRoleStr) && !allowedAgentRoles.includes(membershipRoleStr)) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const res = await pool.query(`
            SELECT pc.id, pc.commission_status, pc.commission_status_updated_at,
                   c.name as carrier_name, p.policy_number
            FROM policy_commissions pc
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN carriers c ON p.carrier_id = c.id
            WHERE pc.agent_id = $1
            ORDER BY pc.commission_status_updated_at DESC NULLS LAST
            LIMIT 50
        `, [user.id]);

        return NextResponse.json({ ok: true, data: res.rows });
    } catch (e: any) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}