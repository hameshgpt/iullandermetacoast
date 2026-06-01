import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { pool } from '@/lib/db/pool';
import { ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const { agentId } = await params;
        if (!agentId) {
            return NextResponse.json<ApiError>({
                ok: false,
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'agentId is required' }
            }, { status: 400 });
        }

        const client = await pool.connect();
        try {
            // Agent info
            const { rows: agentRows } = await client.query(`
                SELECT id, first_name || ' ' || last_name AS name, email, status, is_active
                FROM users WHERE id = $1
            `, [agentId]);

            if (!agentRows.length) {
                return NextResponse.json<ApiError>({
                    ok: false,
                    error: { code: AppErrorCodes.NOT_FOUND, message: 'Agent not found' }
                }, { status: 404 });
            }

            const agent = agentRows[0];

            // All commissions for this agent (comprehensive drilldown)
            const { rows: commissions } = await client.query(`
                SELECT
                    pc.id,
                    cl.first_name || ' ' || cl.last_name AS client_name,
                    cr.name AS carrier_name,
                    p.policy_number,
                    p.status AS policy_status,
                    pc.estimated_annual_premium,
                    pc.commission_status,
                    pc.comp_status,
                    pc.payout_status,
                    pc.agent_commission_amount,
                    pc.paid_commission,
                    pc.review_reason,
                    pc.commission_source,
                    pc.created_at,
                    pc.pay_period_id,
                    pp_direct.period_start_date AS pay_period_start,
                    pp_direct.period_end_date AS pay_period_end,
                    -- Batch info via statement chain
                    pbi.payout_batch_id AS batch_id,
                    pb.title AS batch_title,
                    pb.status AS batch_status,
                    -- Disbursement info
                    d.paid_at AS payment_date,
                    d.payment_method,
                    d.reference_number AS bank_reference,
                    da.allocated_amount AS amount_paid
                FROM policy_commissions pc
                LEFT JOIN policies p ON pc.policy_id = p.id
                LEFT JOIN clients cl ON p.client_id = cl.id
                LEFT JOIN applications a ON p.application_id = a.id
                LEFT JOIN carriers cr ON a.carrier_id = cr.id
                LEFT JOIN pay_periods pp_direct ON pc.pay_period_id = pp_direct.id
                LEFT JOIN producer_statement_lines psl ON psl.policy_commission_id = pc.id
                LEFT JOIN producer_statements ps ON psl.producer_statement_id = ps.id AND ps.status NOT IN ('VOIDED')
                LEFT JOIN payout_batch_items pbi ON pbi.producer_statement_id = ps.id AND pbi.status != 'CANCELLED'
                LEFT JOIN payout_batches pb ON pbi.payout_batch_id = pb.id
                LEFT JOIN disbursement_allocations da ON da.payout_batch_item_id = pbi.id
                LEFT JOIN disbursements d ON da.disbursement_id = d.id AND d.status NOT IN ('VOIDED')
                WHERE pc.agent_id = $1
                  AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
                ORDER BY
                    CASE pc.commission_status
                        WHEN 'PAID' THEN 1
                        WHEN 'POST_DATED' THEN 2
                        WHEN 'PENDING' THEN 3
                        WHEN 'CHARGEBACK' THEN 4
                        ELSE 5
                    END,
                    pc.created_at DESC
            `, [agentId]);

            // Summary totals
            const { rows: [totals] } = await client.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN pc.commission_status = 'PAID' AND pc.comp_status = 'CALCULATED' AND pc.agent_commission_amount > 0
                        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
                        AND NOT EXISTS (
                            SELECT 1 FROM producer_statement_lines psl2
                            JOIN producer_statements ps2 ON psl2.producer_statement_id = ps2.id
                            WHERE psl2.policy_commission_id = pc.id AND ps2.status NOT IN ('VOIDED')
                        )
                        THEN pc.agent_commission_amount ELSE 0 END), 0) AS eligible_unpaid,
                    COUNT(CASE WHEN pc.commission_status = 'PAID' AND pc.comp_status = 'CALCULATED' AND pc.agent_commission_amount > 0
                        AND pc.payout_status NOT IN ('PAID','REVERSED','HELD') AND pc.pay_period_id IS NULL
                        AND NOT EXISTS (
                            SELECT 1 FROM producer_statement_lines psl2
                            JOIN producer_statements ps2 ON psl2.producer_statement_id = ps2.id
                            WHERE psl2.policy_commission_id = pc.id AND ps2.status NOT IN ('VOIDED')
                        )
                        THEN 1 END) AS eligible_count,
                    COALESCE(SUM(CASE WHEN pc.payout_status = 'PAID' THEN pc.agent_commission_amount ELSE 0 END), 0) AS total_paid,
                    COALESCE(SUM(CASE WHEN pc.payout_status = 'HELD' THEN pc.agent_commission_amount ELSE 0 END), 0) AS total_held,
                    COALESCE(SUM(CASE WHEN pc.comp_status = 'NEEDS_REVIEW' THEN pc.agent_commission_amount ELSE 0 END), 0) AS total_review,
                    COALESCE(SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' AND pc.paid_commission > 0 THEN pc.paid_commission ELSE 0 END), 0) AS total_clawback,
                    COUNT(*) AS total_commissions
                FROM policy_commissions pc
                WHERE pc.agent_id = $1
                  AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
            `, [agentId]);

            // Paid period totals
            const { rows: [paidPeriods] } = await client.query(`
                SELECT
                    COALESCE(SUM(da.allocated_amount), 0) AS lifetime,
                    COALESCE(SUM(da.allocated_amount) FILTER (WHERE d.paid_at >= date_trunc('year', CURRENT_DATE)), 0) AS ytd,
                    COALESCE(SUM(da.allocated_amount) FILTER (WHERE d.paid_at >= date_trunc('month', CURRENT_DATE)), 0) AS mtd,
                    COALESCE(SUM(da.allocated_amount) FILTER (WHERE d.paid_at >= date_trunc('week', CURRENT_DATE)), 0) AS wtd
                FROM disbursement_allocations da
                JOIN payout_batch_items pbi ON da.payout_batch_item_id = pbi.id
                JOIN disbursements d ON da.disbursement_id = d.id
                WHERE pbi.payee_user_id = $1
                  AND d.status NOT IN ('VOIDED')
            `, [agentId]);

            return NextResponse.json({
                ok: true,
                data: {
                    agent: {
                        id: agent.id,
                        name: agent.name,
                        email: agent.email,
                        status: agent.status,
                        is_active: agent.is_active,
                    },
                    summary: {
                        eligible_unpaid: parseFloat(totals.eligible_unpaid),
                        eligible_count: parseInt(totals.eligible_count),
                        total_paid: parseFloat(totals.total_paid),
                        total_held: parseFloat(totals.total_held),
                        total_review: parseFloat(totals.total_review),
                        total_clawback: parseFloat(totals.total_clawback),
                        total_commissions: parseInt(totals.total_commissions),
                        lifetime_paid: parseFloat(paidPeriods.lifetime),
                        ytd_paid: parseFloat(paidPeriods.ytd),
                        mtd_paid: parseFloat(paidPeriods.mtd),
                        wtd_paid: parseFloat(paidPeriods.wtd),
                    },
                    commissions: commissions.map((r: any) => ({
                        id: r.id,
                        client_name: (r.client_name || '').trim() || '—',
                        carrier_name: r.carrier_name || '—',
                        policy_number: r.policy_number || '—',
                        policy_status: r.policy_status,
                        annual_premium: parseFloat(r.estimated_annual_premium || '0'),
                        commission_status: r.commission_status,
                        comp_status: r.comp_status,
                        payout_status: r.payout_status,
                        agent_commission: parseFloat(r.agent_commission_amount || '0'),
                        paid_to_agent: parseFloat(r.paid_commission || '0'),
                        clawback: r.commission_status === 'CHARGEBACK' && parseFloat(r.paid_commission || '0') > 0 ? parseFloat(r.paid_commission) : 0,
                        net_payable: r.payout_status === 'PAID' ? 0 : parseFloat(r.agent_commission_amount || '0'),
                        batch_id: r.batch_id,
                        batch_title: r.batch_title,
                        batch_status: r.batch_status,
                        pay_period_start: r.pay_period_start,
                        pay_period_end: r.pay_period_end,
                        payment_date: r.payment_date,
                        payment_method: r.payment_method,
                        bank_reference: r.bank_reference,
                        amount_paid: parseFloat(r.amount_paid || '0'),
                        review_reason: r.review_reason,
                        commission_source: r.commission_source,
                        created_at: r.created_at,
                    })),
                }
            });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json<ApiError>({
            ok: false,
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: e.message || 'An unexpected error occurred' }
        }, { status: e.status || 500 });
    }
}
