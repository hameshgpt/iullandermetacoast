import { pool } from '../db/pool';

// =============================================================================
// payroll_eligible_commissions_v1 — Canonical Eligibility Query
// Used by: /admin/payroll, /api/admin/payroll/eligible, generateStatements()
// =============================================================================

const CANONICAL_ELIGIBILITY_WHERE = `
    pc.comp_status = 'CALCULATED'
    AND pc.commission_status = 'PAID'
    AND pc.agent_commission_amount > 0
    AND pc.payout_status NOT IN ('PAID', 'REVERSED', 'HELD')
    AND pc.pay_period_id IS NULL
    AND NOT EXISTS (
        SELECT 1 FROM producer_statement_lines psl
        JOIN producer_statements ps ON psl.producer_statement_id = ps.id
        WHERE psl.policy_commission_id = pc.id
          AND ps.status NOT IN ('VOIDED')
    )
    AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
`;

export class PayrollRepo {

    // =========================================================================
    // ELIGIBLE COMMISSIONS
    // =========================================================================

    static async getEligibleCommissions(activeAgentsOnly: boolean = false) {
        let query = `
            SELECT pc.id, pc.agent_id, pc.policy_id, pc.agent_commission_amount,
                   pc.paid_commission, pc.commission_status, pc.comp_status,
                   pc.payout_status, pc.review_reason, pc.commission_source,
                   pc.estimated_annual_premium,
                   u.first_name || ' ' || u.last_name AS agent_name,
                   u.email AS agent_email, u.status AS agent_status, u.is_active,
                   cl.first_name || ' ' || cl.last_name AS client_name,
                   cr.name AS carrier_name,
                   p.policy_number
            FROM policy_commissions pc
            JOIN users u ON pc.agent_id = u.id
            JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN clients cl ON p.client_id = cl.id
            LEFT JOIN applications a ON p.application_id = a.id
            LEFT JOIN carriers cr ON a.carrier_id = cr.id
            WHERE ${CANONICAL_ELIGIBILITY_WHERE}
        `;

        if (activeAgentsOnly) {
            query += ` AND u.status = 'ACTIVE' AND u.is_active = true`;
        }

        query += ` ORDER BY u.last_name, u.first_name, pc.created_at`;

        const { rows } = await pool.query(query);
        return rows;
    }

    static async getEligibleSummary() {
        // All eligible
        const { rows: [all] } = await pool.query(`
            SELECT COUNT(*) AS count, COALESCE(SUM(pc.agent_commission_amount), 0) AS amount
            FROM policy_commissions pc
            WHERE ${CANONICAL_ELIGIBILITY_WHERE}
        `);

        // Active agents only
        const { rows: [active] } = await pool.query(`
            SELECT COUNT(*) AS count, COALESCE(SUM(pc.agent_commission_amount), 0) AS amount
            FROM policy_commissions pc
            JOIN users u ON pc.agent_id = u.id
            WHERE ${CANONICAL_ELIGIBILITY_WHERE}
              AND u.status = 'ACTIVE' AND u.is_active = true
        `);

        // By agent
        const { rows: byAgent } = await pool.query(`
            SELECT u.id AS agent_id,
                   u.first_name || ' ' || u.last_name AS agent_name,
                   u.email AS agent_email,
                   u.status AS agent_status,
                   u.is_active,
                   COUNT(*) AS count,
                   SUM(pc.agent_commission_amount) AS amount
            FROM policy_commissions pc
            JOIN users u ON pc.agent_id = u.id
            WHERE ${CANONICAL_ELIGIBILITY_WHERE}
            GROUP BY u.id, u.first_name, u.last_name, u.email, u.status, u.is_active
            ORDER BY SUM(pc.agent_commission_amount) DESC
        `);

        return {
            all: { count: parseInt(all.count), amount: parseFloat(all.amount) },
            active: { count: parseInt(active.count), amount: parseFloat(active.amount) },
            by_agent: byAgent.map(a => ({
                agent_id: a.agent_id,
                agent_name: a.agent_name,
                agent_email: a.agent_email,
                agent_status: a.agent_status,
                is_active: a.is_active,
                count: parseInt(a.count),
                amount: parseFloat(a.amount),
            })),
        };
    }

    // =========================================================================
    // HELD & EXCLUDED
    // =========================================================================

    static async getHeldCommissions() {
        const { rows } = await pool.query(`
            SELECT u.id AS agent_id,
                   u.first_name || ' ' || u.last_name AS agent_name,
                   u.email AS agent_email,
                   u.status AS agent_status,
                   u.is_active,
                   CASE
                       WHEN u.is_active = false THEN 'INACTIVE'
                       WHEN u.status = 'SUSPENDED' THEN 'SUSPENDED'
                       ELSE 'OTHER'
                   END AS hold_reason,
                   COUNT(*) AS count,
                   SUM(pc.agent_commission_amount) AS amount
            FROM policy_commissions pc
            JOIN users u ON pc.agent_id = u.id
            WHERE pc.comp_status = 'CALCULATED'
              AND pc.commission_status = 'PAID'
              AND pc.agent_commission_amount > 0
              AND pc.payout_status NOT IN ('PAID', 'REVERSED')
              AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
              AND (u.is_active = false OR u.status = 'SUSPENDED')
            GROUP BY u.id, u.first_name, u.last_name, u.email, u.status, u.is_active
            ORDER BY SUM(pc.agent_commission_amount) DESC
        `);

        const total_count = rows.reduce((s, r) => s + parseInt(r.count), 0);
        const total_amount = rows.reduce((s, r) => s + parseFloat(r.amount), 0);

        return {
            count: total_count,
            amount: total_amount,
            agents: rows.map(r => ({
                agent_id: r.agent_id,
                agent_name: r.agent_name,
                agent_email: r.agent_email,
                agent_status: r.agent_status,
                is_active: r.is_active,
                hold_reason: r.hold_reason,
                count: parseInt(r.count),
                amount: parseFloat(r.amount),
            })),
        };
    }

    static async getExcludedCommissions() {
        const { rows } = await pool.query(`
            SELECT pc.id, pc.agent_id,
                   u.first_name || ' ' || u.last_name AS agent_name,
                   u.email AS agent_email,
                   pc.agent_commission_amount AS amount,
                   pc.payout_status,
                   pc.review_reason AS exclusion_reason
            FROM policy_commissions pc
            JOIN users u ON pc.agent_id = u.id
            WHERE pc.commission_status = 'PAID'
              AND pc.payout_status = 'HELD'
              AND pc.review_reason IS NOT NULL
              AND pc.review_reason NOT IN ('IMPORTED_SOLD_SHEET_BACKFILL')
        `);

        return {
            count: rows.length,
            amount: rows.reduce((s, r) => s + parseFloat(r.amount || '0'), 0),
            items: rows.map(r => ({
                commission_id: r.id,
                agent_id: r.agent_id,
                agent_name: r.agent_name,
                agent_email: r.agent_email,
                amount: parseFloat(r.amount || '0'),
                exclusion_reason: r.exclusion_reason,
            })),
        };
    }

    // =========================================================================
    // PAID TOTALS — WTD / MTD / YTD / LIFETIME
    // =========================================================================

    static async getPaidTotals() {
        const { rows } = await pool.query(`
            SELECT
                COALESCE(SUM(da.allocated_amount), 0) AS lifetime,
                COALESCE(SUM(da.allocated_amount) FILTER (
                    WHERE d.paid_at >= date_trunc('year', CURRENT_DATE)
                ), 0) AS ytd,
                COALESCE(SUM(da.allocated_amount) FILTER (
                    WHERE d.paid_at >= date_trunc('month', CURRENT_DATE)
                ), 0) AS mtd,
                COALESCE(SUM(da.allocated_amount) FILTER (
                    WHERE d.paid_at >= date_trunc('week', CURRENT_DATE)
                ), 0) AS wtd,
                COUNT(DISTINCT d.id) AS disbursement_count
            FROM disbursement_allocations da
            JOIN disbursements d ON da.disbursement_id = d.id
            WHERE d.status NOT IN ('VOIDED')
        `);

        return {
            lifetime: parseFloat(rows[0].lifetime),
            ytd: parseFloat(rows[0].ytd),
            mtd: parseFloat(rows[0].mtd),
            wtd: parseFloat(rows[0].wtd),
            disbursement_count: parseInt(rows[0].disbursement_count),
        };
    }

    static async getPaidByAgent() {
        const { rows } = await pool.query(`
            SELECT
                pbi.payee_user_id AS agent_id,
                u.first_name || ' ' || u.last_name AS agent_name,
                u.email AS agent_email,
                COALESCE(SUM(da.allocated_amount), 0) AS lifetime,
                COALESCE(SUM(da.allocated_amount) FILTER (
                    WHERE d.paid_at >= date_trunc('year', CURRENT_DATE)
                ), 0) AS ytd,
                COALESCE(SUM(da.allocated_amount) FILTER (
                    WHERE d.paid_at >= date_trunc('month', CURRENT_DATE)
                ), 0) AS mtd,
                COALESCE(SUM(da.allocated_amount) FILTER (
                    WHERE d.paid_at >= date_trunc('week', CURRENT_DATE)
                ), 0) AS wtd,
                MAX(d.paid_at) AS last_payment_date,
                (SELECT d2.reference_number FROM disbursements d2
                 JOIN disbursement_allocations da2 ON da2.disbursement_id = d2.id
                 JOIN payout_batch_items pbi2 ON da2.payout_batch_item_id = pbi2.id
                 WHERE pbi2.payee_user_id = pbi.payee_user_id
                   AND d2.status NOT IN ('VOIDED')
                 ORDER BY d2.paid_at DESC LIMIT 1
                ) AS last_bank_reference
            FROM disbursement_allocations da
            JOIN payout_batch_items pbi ON da.payout_batch_item_id = pbi.id
            JOIN disbursements d ON da.disbursement_id = d.id
            JOIN users u ON pbi.payee_user_id = u.id
            WHERE d.status NOT IN ('VOIDED')
              AND pbi.payee_user_id IS NOT NULL
            GROUP BY pbi.payee_user_id, u.first_name, u.last_name, u.email
            ORDER BY lifetime DESC
        `);

        return rows.map(r => ({
            agent_id: r.agent_id,
            agent_name: r.agent_name,
            agent_email: r.agent_email,
            lifetime: parseFloat(r.lifetime),
            ytd: parseFloat(r.ytd),
            mtd: parseFloat(r.mtd),
            wtd: parseFloat(r.wtd),
            last_payment_date: r.last_payment_date,
            last_bank_reference: r.last_bank_reference,
        }));
    }

    // =========================================================================
    // DRAFT BATCH SUMMARY — commissions assigned to a DRAFT payout batch
    // =========================================================================

    static async getDraftBatchSummary() {
        const { rows } = await pool.query(`
            SELECT
                pbi.payee_user_id AS agent_id,
                u.first_name || ' ' || u.last_name AS agent_name,
                u.email AS agent_email,
                COUNT(DISTINCT psl.id) AS line_count,
                COALESCE(SUM(psl.payable_amount), 0) AS amount,
                pb.id AS batch_id,
                pb.title AS batch_title,
                pb.status AS batch_status,
                pp.period_start_date,
                pp.period_end_date
            FROM payout_batch_items pbi
            JOIN payout_batches pb ON pbi.payout_batch_id = pb.id
            JOIN pay_periods pp ON pb.pay_period_id = pp.id
            JOIN producer_statements ps ON pbi.producer_statement_id = ps.id
            JOIN producer_statement_lines psl ON psl.producer_statement_id = ps.id
            JOIN users u ON pbi.payee_user_id = u.id
            WHERE pb.status = 'DRAFT'
              AND pbi.status != 'CANCELLED'
            GROUP BY pbi.payee_user_id, u.first_name, u.last_name, u.email,
                     pb.id, pb.title, pb.status, pp.period_start_date, pp.period_end_date
            ORDER BY u.last_name, u.first_name
        `);

        const total_count = rows.reduce((s, r) => s + parseInt(r.line_count), 0);
        const total_amount = rows.reduce((s, r) => s + parseFloat(r.amount), 0);

        return {
            count: total_count,
            amount: total_amount,
            batch_id: rows[0]?.batch_id || null,
            batch_title: rows[0]?.batch_title || null,
            pay_period: rows[0] ? `${rows[0].period_start_date} to ${rows[0].period_end_date}` : null,
            agents: rows.map(r => ({
                agent_id: r.agent_id,
                agent_name: r.agent_name,
                agent_email: r.agent_email,
                count: parseInt(r.line_count),
                amount: parseFloat(r.amount),
            })),
        };
    }

    // =========================================================================
    // BATCH STATUS
    // =========================================================================

    static async getBatchStatus() {
        const { rows } = await pool.query(`
            SELECT
                COUNT(*) FILTER (WHERE status = 'DRAFT') AS draft,
                COUNT(*) FILTER (WHERE status IN ('PENDING_APPROVAL', 'APPROVED')) AS approved,
                COUNT(*) FILTER (WHERE status = 'PAID') AS paid,
                COUNT(*) FILTER (WHERE status = 'PARTIALLY_PAID') AS partially_paid,
                COUNT(*) AS total
            FROM payout_batches
        `);

        return {
            draft: parseInt(rows[0].draft),
            approved: parseInt(rows[0].approved),
            paid: parseInt(rows[0].paid),
            partially_paid: parseInt(rows[0].partially_paid),
            total: parseInt(rows[0].total),
        };
    }

    // =========================================================================
    // WIRE SUMMARY EXPORT — One row per agent (for bank payment)
    // =========================================================================

    static async getWireSummaryData(batchId: string) {
        const { rows } = await pool.query(`
            SELECT
                u.first_name || ' ' || u.last_name AS agent_name,
                u.email AS agent_email,
                pbi.approved_amount AS wire_amount,
                pp.period_start_date AS pay_period_start,
                pp.period_end_date AS pay_period_end,
                pb.id AS batch_id,
                pb.status AS batch_status,
                '' AS payment_reference,
                '' AS notes
            FROM payout_batch_items pbi
            JOIN payout_batches pb ON pbi.payout_batch_id = pb.id
            JOIN pay_periods pp ON pb.pay_period_id = pp.id
            JOIN users u ON pbi.payee_user_id = u.id
            WHERE pb.id = $1
              AND pbi.status != 'CANCELLED'
            ORDER BY u.last_name, u.first_name
        `, [batchId]);

        return rows.map(r => ({
            agent_name: r.agent_name,
            agent_email: r.agent_email,
            wire_amount: parseFloat(r.wire_amount || '0'),
            pay_period_start: r.pay_period_start,
            pay_period_end: r.pay_period_end,
            batch_id: r.batch_id,
            batch_status: r.batch_status,
            payment_reference: r.payment_reference,
            notes: r.notes,
        }));
    }

    // =========================================================================
    // WIRE DETAIL EXPORT — One row per commission line (backup only)
    // Does NOT include wire_amount to prevent dangerous summing
    // =========================================================================

    static async getWireDetailData(batchId: string) {
        const { rows } = await pool.query(`
            SELECT
                u.first_name || ' ' || u.last_name AS agent_name,
                u.email AS agent_email,
                cl.first_name || ' ' || cl.last_name AS client,
                cr.name AS carrier,
                p.policy_number,
                pc.estimated_annual_premium AS annual_premium,
                psl.payable_amount AS commission_amount,
                pp.period_start_date AS pay_period_start,
                pp.period_end_date AS pay_period_end,
                pb.id AS batch_id,
                pb.status AS batch_status,
                '' AS payment_reference,
                '' AS notes
            FROM payout_batch_items pbi
            JOIN payout_batches pb ON pbi.payout_batch_id = pb.id
            JOIN pay_periods pp ON pb.pay_period_id = pp.id
            JOIN producer_statements ps ON pbi.producer_statement_id = ps.id
            JOIN producer_statement_lines psl ON psl.producer_statement_id = ps.id
            JOIN policy_commissions pc ON psl.policy_commission_id = pc.id
            JOIN users u ON pbi.payee_user_id = u.id
            LEFT JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN clients cl ON p.client_id = cl.id
            LEFT JOIN applications a ON p.application_id = a.id
            LEFT JOIN carriers cr ON a.carrier_id = cr.id
            WHERE pb.id = $1
              AND pbi.status != 'CANCELLED'
            ORDER BY u.last_name, u.first_name, cl.last_name, cl.first_name
        `, [batchId]);

        return rows.map(r => ({
            agent_name: r.agent_name,
            agent_email: r.agent_email,
            client: (r.client || '').trim(),
            carrier: r.carrier || '',
            policy_number: r.policy_number || '',
            annual_premium: parseFloat(r.annual_premium || '0'),
            commission_amount: parseFloat(r.commission_amount || '0'),
            pay_period_start: r.pay_period_start,
            pay_period_end: r.pay_period_end,
            batch_id: r.batch_id,
            batch_status: r.batch_status,
            payment_reference: r.payment_reference,
            notes: r.notes,
        }));
    }

    // Keep legacy method for backward compatibility
    static async getWireExportData(batchId: string) {
        return this.getWireSummaryData(batchId);
    }

    // =========================================================================
    // FULL PAYROLL SUMMARY (single call for dashboard)
    // =========================================================================

    static async getPayrollDashboard() {
        const [eligible, held, excluded, paid, paidByAgent, batches, draftBatch] = await Promise.all([
            this.getEligibleSummary(),
            this.getHeldCommissions(),
            this.getExcludedCommissions(),
            this.getPaidTotals(),
            this.getPaidByAgent(),
            this.getBatchStatus(),
            this.getDraftBatchSummary(),
        ]);

        return { eligible, held, excluded, paid, paid_by_agent: paidByAgent, batches, draft_batch: draftBatch };
    }

    // =========================================================================
    // AGENT PAID COMMISSIONS (for agent-facing view)
    // =========================================================================

    static async getAgentPaidCommissions(agentId: string) {
        const { rows } = await pool.query(`
            SELECT
                pc.id AS commission_id,
                pc.agent_commission_amount,
                pc.paid_commission,
                pc.payout_status,
                cl.first_name || ' ' || cl.last_name AS client_name,
                cr.name AS carrier_name,
                p.policy_number,
                d.paid_at AS payment_date,
                d.payment_method,
                d.reference_number AS bank_reference,
                da.allocated_amount AS amount_paid
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            LEFT JOIN clients cl ON p.client_id = cl.id
            LEFT JOIN applications a ON p.application_id = a.id
            LEFT JOIN carriers cr ON a.carrier_id = cr.id
            LEFT JOIN producer_statement_lines psl ON psl.policy_commission_id = pc.id
            LEFT JOIN producer_statements ps ON psl.producer_statement_id = ps.id
            LEFT JOIN payout_batch_items pbi ON pbi.producer_statement_id = ps.id AND pbi.status != 'CANCELLED'
            LEFT JOIN disbursement_allocations da ON da.payout_batch_item_id = pbi.id
            LEFT JOIN disbursements d ON da.disbursement_id = d.id AND d.status NOT IN ('VOIDED')
            WHERE pc.agent_id = $1
              AND pc.payout_status = 'PAID'
            ORDER BY d.paid_at DESC NULLS LAST, pc.updated_at DESC
        `, [agentId]);

        return rows;
    }
}
