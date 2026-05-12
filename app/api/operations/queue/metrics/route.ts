import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        let orgFilter = '';
        let queryParams: any[] = [];
        
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_MANAGER' || user.membership_role === 'ORG_AGENT') {
                orgFilter = `AND organization_id = $1`;
                queryParams.push(user.organization_id);
            } else {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
        }

        // Additional filter for agents (own cases only)
        let agentFilter = '';
        if (user.role !== 'ADMIN' && user.role !== 'OPS' && user.membership_role === 'ORG_AGENT') {
            agentFilter = `AND agent_id = $${queryParams.length + 1}`;
            queryParams.push(user.id);
        }

        const metricsQuery = `
            SELECT 
                COUNT(*) FILTER (WHERE status = 'ISSUED') as issued_not_placed,
                COUNT(*) FILTER (WHERE status = 'IN_UNDERWRITING' AND updated_at < NOW() - INTERVAL '30 days') as stale_cases,
                (SELECT COUNT(DISTINCT pc.id) FROM policy_commissions pc JOIN policies p ON pc.policy_id = p.id JOIN applications a2 ON p.application_id = a2.id WHERE a2.status = 'PLACED' AND pc.reconciliation_status = 'PENDING' ${orgFilter.replace('organization_id', 'a2.organization_id')} ${agentFilter.replace('agent_id', 'a2.agent_id')}) as placed_not_confirmed,
                (SELECT COUNT(DISTINCT pc.id) FROM policy_commissions pc JOIN policies p2 ON pc.policy_id = p2.id JOIN applications a3 ON p2.application_id = a3.id WHERE pc.has_discrepancy = true ${orgFilter.replace('organization_id', 'a3.organization_id')} ${agentFilter.replace('agent_id', 'a3.agent_id')}) as discrepancies
            FROM applications
            WHERE 1=1 ${orgFilter} ${agentFilter}
        `;

        const { rows } = await pool.query(metricsQuery, queryParams);
        
        return NextResponse.json({ 
            ok: true, 
            data: {
                issued_not_placed: parseInt(rows[0].issued_not_placed),
                stale_cases: parseInt(rows[0].stale_cases),
                placed_not_confirmed: parseInt(rows[0].placed_not_confirmed),
                discrepancies: parseInt(rows[0].discrepancies)
            } 
        });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
