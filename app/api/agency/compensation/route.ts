import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        // Ensure user is an ORG_ADMIN or ORG_OWNER
        if (user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_OWNER') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Fetch comp rules for the agency
        const { rows } = await pool.query(`
            SELECT 
                r.id, r.user_id, r.carrier_id, r.product_type, r.payout_percent, r.contract_assignment_type as assignment_type,
                r.effective_start_date, r.effective_end_date, r.created_at,
                u.first_name, u.last_name,
                c.name as carrier_name
            FROM organization_user_comp_rules r
            JOIN users u ON r.user_id = u.id
            JOIN carriers c ON r.carrier_id = c.id
            WHERE r.organization_id = $1
            ORDER BY u.last_name ASC, c.name ASC
        `, [user.organization_id]);

        return NextResponse.json({ ok: true, data: { rules: rows, organization_id: user.organization_id } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
