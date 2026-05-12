import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user) return NextResponse.json({ ok: false, error: { message: 'Unauthorized natively' } }, { status: 401 });

        // Ensure user has access to the application
        const { rows: apps } = await pool.query(`SELECT organization_id FROM applications WHERE id = $1`, [params.id]);
        if (apps.length === 0) return NextResponse.json({ ok: false, error: { message: 'Application not found' } }, { status: 404 });
        
        const orgId = apps[0].organization_id;

        const isGlobalAdmin = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAgent = user.membership_role === 'ORG_AGENT';

        if (!isGlobalAdmin) {
            if (user.organization_id !== orgId) {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
            if (isOrgAgent) {
                const { rows: access } = await pool.query(`SELECT public.user_owns_entity('APPLICATION', $1, $2) as has_access`, [params.id, user.id]);
                if (!access[0].has_access) {
                    return NextResponse.json({ ok: false, error: { message: 'Forbidden: You do not have access to this case' } }, { status: 403 });
                }
            }
        }

        let query = `SELECT * FROM carrier_update_events WHERE application_id = $1`;
        if (isOrgAgent) {
            query += ` AND applied_state = 'APPLIED'`;
        }
        query += ` ORDER BY created_at DESC`;

        const { rows } = await pool.query(query, [params.id]);

        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
