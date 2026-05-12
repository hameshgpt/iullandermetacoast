import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const client = await pool.connect();
        try {
            // 1. Diagnostics Issues Count
            const { rows: diag } = await client.query(`
                SELECT 
                    (SELECT COUNT(*) FROM users WHERE status = 'ACTIVE' AND role IN ('AGENT', 'MANAGER') AND id NOT IN (SELECT user_id FROM organization_memberships WHERE is_primary = true AND is_active = true)) as missing_primary,
                    (SELECT COUNT(*) FROM organization_memberships om JOIN organization_memberships mgr_om ON om.reports_to_user_id = mgr_om.user_id AND mgr_om.is_primary = true WHERE om.organization_id != mgr_om.organization_id AND om.is_active = true AND mgr_om.is_active = true) as cross_org,
                    (SELECT COUNT(*) FROM policy_commissions WHERE comp_status = 'CALCULATED' AND (snapshot_top_contract_percent IS NULL OR snapshot_payout_percent IS NULL OR snapshot_contract_assignment_type IS NULL)) as orphaned
            `);

            const totalDiagnosticIssues = parseInt(diag[0].missing_primary) + parseInt(diag[0].cross_org) + parseInt(diag[0].orphaned);

            // 2. Queue Aging
            const { rows: aging } = await client.query(`
                SELECT 
                    COUNT(*) as total_queue,
                    SUM(CASE WHEN created_at < NOW() - INTERVAL '24 hours' THEN 1 ELSE 0 END) as older_than_24h,
                    SUM(CASE WHEN created_at < NOW() - INTERVAL '48 hours' THEN 1 ELSE 0 END) as older_than_48h
                FROM policy_commissions 
                WHERE comp_status = 'NEEDS_REVIEW'
            `);

            // 3. Rollbacks
            // Assumes system_events table or similar. If not, we just return 0.
            let rollbackCount = 0;
            try {
                const { rows: rollbacks } = await client.query(`
                    SELECT COUNT(*) as count 
                    FROM system_events 
                    WHERE event_type = 'LEGACY_COMP_ENGINE_TRIGGERED' 
                      AND created_at >= NOW() - INTERVAL '24 hours'
                `);
                rollbackCount = parseInt(rollbacks[0].count);
            } catch (e) {
                // Table might not have this event type or not exist
            }

            return NextResponse.json({
                ok: true,
                data: {
                    diagnostics_issues: totalDiagnosticIssues,
                    queue: {
                        total: parseInt(aging[0].total_queue || '0'),
                        older_than_24h: parseInt(aging[0].older_than_24h || '0'),
                        older_than_48h: parseInt(aging[0].older_than_48h || '0')
                    },
                    rollbacks_24h: rollbackCount
                }
            }, {
                headers: {
                    'Cache-Control': 'private, max-age=60'
                }
            });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
