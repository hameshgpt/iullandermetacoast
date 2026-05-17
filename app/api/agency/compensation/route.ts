import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        if (user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Fetch comp rules for the agency
        // Fetch comp rules for the agency
        const { rows } = await pool.query(`
            SELECT 
                r.id, r.user_id, r.carrier_id, r.carrier_product_name, r.product_type, r.payout_percent, r.contract_assignment_type as assignment_type,
                r.effective_start_date, r.effective_end_date, r.created_at,
                u.first_name, u.last_name,
                c.name as carrier_name,
                m.membership_role
            FROM organization_user_comp_rules r
            JOIN users u ON r.user_id = u.id
            JOIN carriers c ON r.carrier_id = c.id
            JOIN organization_memberships m ON m.user_id = r.user_id AND m.organization_id = r.organization_id
            WHERE r.organization_id = $1 AND m.is_active = true
            ORDER BY u.last_name ASC, c.name ASC
        `, [user.organization_id]);

        const contractRes = await pool.query(`
            SELECT oc.id, oc.carrier_id, oc.carrier_product_name, oc.product_type, oc.top_contract_percent as max_agency_comp_percent, c.name as carrier_name
            FROM organization_contracts oc
            JOIN carriers c ON c.id = oc.carrier_id
            WHERE oc.organization_id = $1 AND oc.is_active = true
            ORDER BY c.name ASC, oc.carrier_product_name ASC
        `, [user.organization_id]);

        return NextResponse.json({ ok: true, data: { rules: rows, organization_id: user.organization_id, contracts: contractRes.rows } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
