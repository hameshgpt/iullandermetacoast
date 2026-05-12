import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const tab = searchParams.get('tab') || 'issued_not_placed'; // 'issued_not_placed', 'placed_not_confirmed', 'discrepancies', 'stale_cases', 'all'
        
        let orgFilter = '';
        let queryParams: any[] = [];
        
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER', 'ORG_AGENT'].includes(user.membership_role as string)) {
                orgFilter = `a.organization_id = $1`;
                queryParams.push(user.organization_id);
                
                if (user.membership_role === 'ORG_AGENT') {
                    orgFilter += ` AND a.agent_id = $2`;
                    queryParams.push(user.id);
                }
            } else {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
        } else {
            orgFilter = '1=1';
        }

        let whereClause = orgFilter;

        if (tab === 'issued_not_placed') {
            whereClause += ` AND a.status = 'ISSUED'`;
        } else if (tab === 'stale_cases') {
            whereClause += ` AND a.status = 'IN_UNDERWRITING' AND a.updated_at < NOW() - INTERVAL '30 days'`;
        } else if (tab === 'placed_not_confirmed') {
            whereClause += ` AND a.status = 'PLACED' AND pc.reconciliation_status = 'PENDING'`;
        } else if (tab === 'discrepancies') {
            whereClause += ` AND pc.has_discrepancy = true`;
        }

        const query = `
            SELECT 
                a.id as application_id, a.client_id, a.agent_id, a.organization_id, 
                a.carrier_id, a.product_type, a.status, a.annual_premium, a.submission_date, a.updated_at,
                pc.id as policy_commission_id, pc.estimated_commission, pc.confirmed_commission_amount,
                pc.reconciliation_status, pc.has_discrepancy
            FROM applications a
            LEFT JOIN policies p ON p.application_id = a.id
            LEFT JOIN policy_commissions pc ON pc.policy_id = p.id
            WHERE ${whereClause}
            ORDER BY a.updated_at DESC
            LIMIT 100
        `;

        const { rows } = await pool.query(query, queryParams);
        
        return NextResponse.json({ ok: true, data: { cases: rows } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
