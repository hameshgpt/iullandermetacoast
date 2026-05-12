import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

function isValidUUID(uuid: string) {
    const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return regex.test(uuid);
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const orgId = params.id;
        if (!isValidUUID(orgId)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const user = await requireUser();
        
        // Authorization
        let canRead = false;
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            canRead = true;
        } else if (user.organization_id === orgId && (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN')) {
            canRead = true;
        }

        if (!canRead) {
            await writeAuditLog(
                pool, user.id, 'STATEMENT_ACCESS_DENIED', 'ORGANIZATION', orgId,
                null, null, 'UI_ADMIN', user.role, orgId, null, 'Insufficient permissions',
                { method: 'GET', route: '/api/admin/agencies/[id]/statements', effective_role: user.membership_role || user.role }
            );
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Read all statements for the org
        // Group by statement_period
        const res = await pool.query(`
            SELECT statement_period, period_start, period_end,
                   SUM(amount) FILTER (WHERE entry_type = 'COMMISSION_EARNED') as gross_commission,
                   SUM(amount) FILTER (WHERE entry_type = 'AGENT_PAYOUT') as agent_payout,
                   SUM(amount) FILTER (WHERE entry_type = 'MANAGER_OVERRIDE') as manager_override,
                   SUM(amount) FILTER (WHERE entry_type = 'AGENCY_SPREAD') as agency_spread,
                   SUM(amount) FILTER (WHERE entry_type = 'CHARGEBACK_DEBIT') as chargeback_debit,
                   SUM(amount) FILTER (WHERE entry_type = 'RECOVERY_CREDIT') as recovery_credit,
                   SUM(annual_premium) FILTER (WHERE entry_type = 'COMMISSION_EARNED') as gross_premium
            FROM commission_ledger_entries
            WHERE organization_id = $1
            GROUP BY statement_period, period_start, period_end
            ORDER BY statement_period DESC
        `, [orgId]);

        return NextResponse.json({ ok: true, statements: res.rows });

    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ ok: false, error: { message: e.message || 'Internal error', code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
