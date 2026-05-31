import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { pool } from '@/lib/db/pool';
import { ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const client = await pool.connect();

        try {
            // Summary metrics
            const summaryResult = await client.query(`
                SELECT
                    COUNT(*) as chargeback_count,
                    COALESCE(SUM(pc.estimated_annual_premium), 0) as chargeback_ap,
                    COALESCE(SUM(CASE WHEN pc.paid_commission > 0 THEN pc.paid_commission ELSE 0 END), 0) as agent_clawbacks,
                    COUNT(CASE WHEN pc.comp_status = 'NEEDS_REVIEW' THEN 1 END) as needs_review_count,
                    COALESCE(SUM(CASE WHEN pc.agency_gross_commission IS NOT NULL AND pc.agency_gross_commission > 0 THEN pc.agency_gross_commission ELSE 0 END), 0) as known_agency_lost_gross,
                    COUNT(CASE WHEN pc.agency_gross_commission IS NOT NULL AND pc.agency_gross_commission > 0 THEN 1 END) as agency_gross_populated_count
                FROM policy_commissions pc
                WHERE pc.commission_status = 'CHARGEBACK'
                  AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
            `);

            // Total commission rows for rate denominator
            const totalResult = await client.query(`
                SELECT COUNT(*) as total_commission_rows
                FROM policy_commissions pc
                LEFT JOIN policies p ON pc.policy_id = p.id
                WHERE (pc.is_test_data IS NULL OR pc.is_test_data = false)
                  AND p.policy_number NOT LIKE 'TEST-%'
            `);

            // By Agent breakdown
            const byAgentResult = await client.query(`
                SELECT
                    u.first_name || ' ' || u.last_name as agent_name,
                    COUNT(*) as total_policies,
                    COUNT(*) FILTER (WHERE pc.commission_status = 'CHARGEBACK') as chargebacks,
                    ROUND(100.0 * COUNT(*) FILTER (WHERE pc.commission_status = 'CHARGEBACK') / NULLIF(COUNT(*), 0), 1) as cb_rate,
                    COALESCE(SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN pc.estimated_annual_premium ELSE 0 END), 0) as cb_ap,
                    COALESCE(SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' AND pc.paid_commission > 0 THEN pc.paid_commission ELSE 0 END), 0) as agent_clawback
                FROM policy_commissions pc
                JOIN users u ON pc.agent_id = u.id
                WHERE (pc.is_test_data IS NULL OR pc.is_test_data = false)
                GROUP BY u.first_name, u.last_name
                ORDER BY chargebacks DESC, total_policies DESC
            `);

            // By Carrier breakdown
            const byCarrierResult = await client.query(`
                SELECT
                    COALESCE(cr.name, 'Unknown') as carrier_name,
                    COUNT(*) as total_policies,
                    COUNT(*) FILTER (WHERE pc.commission_status = 'CHARGEBACK') as chargebacks,
                    ROUND(100.0 * COUNT(*) FILTER (WHERE pc.commission_status = 'CHARGEBACK') / NULLIF(COUNT(*), 0), 1) as cb_rate,
                    COALESCE(SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN pc.estimated_annual_premium ELSE 0 END), 0) as cb_ap
                FROM policy_commissions pc
                JOIN policies p ON pc.policy_id = p.id
                JOIN applications a ON p.application_id = a.id
                LEFT JOIN carriers cr ON a.carrier_id = cr.id
                WHERE (pc.is_test_data IS NULL OR pc.is_test_data = false)
                GROUP BY cr.name
                ORDER BY chargebacks DESC, total_policies DESC
            `);

            // Detail rows
            const detailResult = await client.query(`
                SELECT
                    pc.id,
                    c.first_name || ' ' || c.last_name as client_name,
                    u.first_name || ' ' || u.last_name as agent_name,
                    COALESCE(cr.name, 'Unknown') as carrier_name,
                    p.policy_number,
                    p.status as policy_status,
                    pc.estimated_annual_premium as ap,
                    pc.paid_commission,
                    pc.agent_commission_amount,
                    pc.comp_status,
                    pc.review_reason,
                    pc.created_at
                FROM policy_commissions pc
                LEFT JOIN policies p ON pc.policy_id = p.id
                LEFT JOIN clients c ON p.client_id = c.id
                LEFT JOIN users u ON pc.agent_id = u.id
                LEFT JOIN applications a ON p.application_id = a.id
                LEFT JOIN carriers cr ON a.carrier_id = cr.id
                WHERE pc.commission_status = 'CHARGEBACK'
                  AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
                ORDER BY pc.estimated_annual_premium DESC NULLS LAST
            `);

            const summary = summaryResult.rows[0];
            const totalRows = parseInt(totalResult.rows[0].total_commission_rows, 10);

            return NextResponse.json({
                ok: true,
                data: {
                    summary: {
                        chargeback_count: parseInt(summary.chargeback_count, 10),
                        chargeback_ap: parseFloat(summary.chargeback_ap),
                        agent_clawbacks: parseFloat(summary.agent_clawbacks),
                        needs_review_count: parseInt(summary.needs_review_count, 10),
                        known_agency_lost_gross: parseFloat(summary.known_agency_lost_gross),
                        agency_gross_populated_count: parseInt(summary.agency_gross_populated_count, 10),
                        total_commission_rows: totalRows,
                        chargeback_rate: totalRows > 0 ? Math.round(1000 * parseInt(summary.chargeback_count, 10) / totalRows) / 10 : 0,
                    },
                    by_agent: byAgentResult.rows.map((r: any) => ({
                        agent_name: r.agent_name,
                        total_policies: parseInt(r.total_policies, 10),
                        chargebacks: parseInt(r.chargebacks, 10),
                        cb_rate: parseFloat(r.cb_rate),
                        cb_ap: parseFloat(r.cb_ap),
                        agent_clawback: parseFloat(r.agent_clawback),
                    })),
                    by_carrier: byCarrierResult.rows.map((r: any) => ({
                        carrier_name: r.carrier_name,
                        total_policies: parseInt(r.total_policies, 10),
                        chargebacks: parseInt(r.chargebacks, 10),
                        cb_rate: parseFloat(r.cb_rate),
                        cb_ap: parseFloat(r.cb_ap),
                    })),
                    details: detailResult.rows,
                }
            });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json<ApiError>({
            ok: false,
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message || 'An unexpected server error occurred' }
        }, { status: e.status || 500 });
    }
}
