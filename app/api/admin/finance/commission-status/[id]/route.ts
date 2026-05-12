import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const res = await pool.query(`
            SELECT pc.id, pc.commission_status, pc.commission_status_updated_at, pc.commission_status_updated_by,
                   pc.organization_id, p.carrier_id, pc.agent_id, pc.policy_id,
                   o.name as organization_name, c.name as carrier_name, 
                   u.email as agent_email, u.first_name as agent_first_name, u.last_name as agent_last_name,
                   p.policy_number,
                   op.email as updated_by_email
            FROM policy_commissions pc
            LEFT JOIN organizations o ON pc.organization_id = o.id
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN carriers c ON p.carrier_id = c.id
            LEFT JOIN users u ON pc.agent_id = u.id
            LEFT JOIN users op ON pc.commission_status_updated_by = op.id
            WHERE pc.id = $1
        `, [params.id]);

        if (res.rows.length === 0) {
            return NextResponse.json({ error: 'Not found' }, { status: 404 });
        }

        return NextResponse.json({ ok: true, data: res.rows[0] });
    } catch (e: any) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
