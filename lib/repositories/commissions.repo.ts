import { PoolClient } from 'pg';
import { CompensationResult } from '../services/compensation.engine';
import { UpdateCommissionInput, CommissionDto, CommissionListFilters } from '../validators/commissions';
import { emitNotification } from '../services/notification.service';
export const COMMISSION_INTERNAL_PROJECTION = `
    id, policy_id, agent_id, estimated_annual_premium, estimated_commission,
    paid_commission, commission_status, carrier_statement_date, created_at,
    updated_at, agency_comp_percent, matched_agency_schedule_id, matched_agent_schedule_id, agency_gross_commission,
    agent_payout_class, agent_commission_percent, agent_advance_months, agent_commission_amount,
    agency_net_override_spread, calculated_at, calculation_version, comp_status,
    organization_contract_id, organization_user_comp_rule_id, snapshot_top_contract_percent,
    snapshot_allowed_agency_retention_percent, snapshot_payout_percent, snapshot_contract_assignment_type,
    snapshot_payout_role, snapshot_organization_id, calc_version, review_reason,
    commission_source
`;

export const COMMISSION_PUBLIC_PROJECTION = `
    id, policy_id, agent_id, estimated_annual_premium, estimated_commission,
    paid_commission, commission_status, carrier_statement_date, created_at,
    updated_at, comp_status, agent_payout_class, agent_commission_amount, agent_commission_percent,
    agent_advance_months, review_reason, commission_source
`;

// ═══════════════════════════════════════════════════════
// INVARIANT VALIDATION
// ═══════════════════════════════════════════════════════

function validatePayoutClassInvariants(data: Partial<CompensationResult>) {
    if (data.agent_payout_class === 'STANDARD') {
        if (data.agent_commission_percent !== 35 || data.agent_advance_months !== 9) throw new Error("INVARIANT_VIOLATION: STANDARD must be 35% and 9 advance months.");
    } else if (data.agent_payout_class === 'GRADED') {
        if (data.agent_commission_percent !== 25 || data.agent_advance_months !== 9) throw new Error("INVARIANT_VIOLATION: GRADED must be 25% and 9 advance months.");
    } else if (data.agent_payout_class === 'GI') {
        if (data.agent_commission_percent !== 20 || data.agent_advance_months !== 9) throw new Error("INVARIANT_VIOLATION: GI must be 20% and 9 advance months.");
    } else if (data.agent_payout_class === 'UNKNOWN') {
        if (data.comp_status !== 'NEEDS_REVIEW' || data.agent_commission_percent !== 0 || data.agent_advance_months !== 0 || data.agent_commission_amount != null) {
            throw new Error("INVARIANT_VIOLATION: UNKNOWN must be NEEDS_REVIEW with zeroed mathematical fields.");
        }
    }
}

// ═══════════════════════════════════════════════════════
// INSERT — Fully hydrated commission from engine output
// ═══════════════════════════════════════════════════════

export async function insertHydratedCommission(
    client: PoolClient,
    data: {
        policy_id: string;
        agent_id: string;
        estimated_annual_premium: number;
        is_test_data?: boolean;
    } & CompensationResult
): Promise<CommissionDto> {
    // Production guardrail: Reject test data insertion in production
    if (data.is_test_data && process.env.NODE_ENV === 'production') {
        throw new Error('PRODUCTION_GUARDRAIL: Cannot insert is_test_data=true records in production environment.');
    }

    // Production guardrail: NEEDS_REVIEW rows must always have a review_reason
    // to prevent orphaned rows invisible to the Review Queue
    if (data.comp_status === 'NEEDS_REVIEW' && !data.review_reason) {
        throw new Error('PRODUCTION_GUARDRAIL: NEEDS_REVIEW commission must have a non-null review_reason.');
    }

    const { rows } = await client.query(
        `INSERT INTO policy_commissions 
         (policy_id, agent_id, estimated_annual_premium, commission_status, comp_status,
          matched_agency_schedule_id, matched_agent_schedule_id, agency_comp_percent, agency_gross_commission,
          agent_payout_class, agent_commission_percent, agent_advance_months, agent_commission_amount,
          agency_net_override_spread, calculated_at, calculation_version,
          organization_contract_id, organization_user_comp_rule_id, snapshot_top_contract_percent,
          snapshot_allowed_agency_retention_percent, snapshot_payout_percent, snapshot_contract_assignment_type,
          snapshot_payout_role, snapshot_organization_id, calc_version, review_reason, commission_source)
         VALUES ($1, $2, $3, 'PENDING', $4, $5, $6, $7, $8, COALESCE($9, 'UNKNOWN'), $10, $11, $12, $13, NOW(), 1,
                 $14, $15, $16, $17, $18, $19, $20, $21, COALESCE($22, 'v2_org'), $23, COALESCE($24, 'COMP_ENGINE_CALCULATED'))
         RETURNING ${COMMISSION_INTERNAL_PROJECTION};`,
        [
            data.policy_id,
            data.agent_id,
            data.estimated_annual_premium,
            data.comp_status,
            data.matched_agency_schedule_id,
            data.matched_agent_schedule_id,
            data.agency_comp_percent,
            data.agency_gross_commission,
            data.agent_payout_class,
            data.agent_commission_percent,
            data.agent_advance_months,
            data.agent_commission_amount,
            data.agency_net_override_spread,
            data.organization_contract_id || null,
            data.organization_user_comp_rule_id || null,
            data.snapshot_top_contract_percent || null,
            data.snapshot_allowed_agency_retention_percent || null,
            data.snapshot_payout_percent || null,
            data.snapshot_contract_assignment_type || null,
            data.snapshot_payout_role || null,
            data.snapshot_organization_id || null,
            data.calc_version || 'v2_org',
            data.review_reason || null,
            data.commission_source || 'COMP_ENGINE_CALCULATED'
        ]
    );
    const inserted = rows[0] as CommissionDto;

    if (data.comp_status === 'NEEDS_REVIEW') {
        const { rows: admins } = await client.query(`SELECT id FROM users WHERE role IN ('ADMIN', 'OPS') AND status = 'ACTIVE'`);
        for (const admin of admins) {
            await emitNotification({
                user_id: admin.id,
                type: 'REVIEW',
                category: 'OPERATIONAL',
                signal: 'NEEDS_REVIEW',
                title: 'Action Required: Commission Needs Review',
                message: `A new commission requires review. Reason: ${data.review_reason}`,
                link_target: '/admin/comp-review'
            }, client);
        }
    }

    return inserted;
}

// ═══════════════════════════════════════════════════════
// UPDATE — Recalculation path (premium/carrier/product change)
// ═══════════════════════════════════════════════════════

export async function updateCommissionCompensation(
    client: PoolClient,
    id: string,
    data: {
        estimated_annual_premium: number;
    } & CompensationResult
): Promise<CommissionDto> {
    await client.query("SET LOCAL mcf.admin_bypass = 'true'");
    const { rows } = await client.query(
        `UPDATE policy_commissions SET
            estimated_annual_premium = $2,
            comp_status = $3,
            matched_agency_schedule_id = $4,
            matched_agent_schedule_id = $5,
            agency_comp_percent = $6,
            agency_gross_commission = $7,
            agent_payout_class = COALESCE($8, 'UNKNOWN'),
            agent_commission_percent = $9,
            agent_advance_months = $10,
            agent_commission_amount = $11,
            agency_net_override_spread = $12,
            organization_contract_id = COALESCE($13, organization_contract_id),
            organization_user_comp_rule_id = COALESCE($14, organization_user_comp_rule_id),
            snapshot_top_contract_percent = COALESCE($15, snapshot_top_contract_percent),
            snapshot_allowed_agency_retention_percent = COALESCE($16, snapshot_allowed_agency_retention_percent),
            snapshot_payout_percent = COALESCE($17, snapshot_payout_percent),
            snapshot_contract_assignment_type = COALESCE($18, snapshot_contract_assignment_type),
            snapshot_payout_role = COALESCE($19, snapshot_payout_role),
            snapshot_organization_id = COALESCE($20, snapshot_organization_id),
            calc_version = COALESCE($21, calc_version),
            review_reason = $22,
            calculated_at = NOW(),
            calculation_version = COALESCE(calculation_version, 0) + 1,
            updated_at = NOW()
         WHERE id = $1
         RETURNING ${COMMISSION_INTERNAL_PROJECTION};`,
        [
            id,
            data.estimated_annual_premium,
            data.comp_status,
            data.matched_agency_schedule_id,
            data.matched_agent_schedule_id,
            data.agency_comp_percent,
            data.agency_gross_commission,
            data.agent_payout_class,
            data.agent_commission_percent,
            data.agent_advance_months,
            data.agent_commission_amount,
            data.agency_net_override_spread,
            data.organization_contract_id || null,
            data.organization_user_comp_rule_id || null,
            data.snapshot_top_contract_percent || null,
            data.snapshot_allowed_agency_retention_percent || null,
            data.snapshot_payout_percent || null,
            data.snapshot_contract_assignment_type || null,
            data.snapshot_payout_role || null,
            data.snapshot_organization_id || null,
            data.calc_version || null,
            data.review_reason || null
        ]
    );
    const updated = rows[0] as CommissionDto;

    if (data.comp_status === 'NEEDS_REVIEW') {
        const { rows: admins } = await client.query(`SELECT id FROM users WHERE role IN ('ADMIN', 'OPS') AND status = 'ACTIVE'`);
        for (const admin of admins) {
            await emitNotification({
                user_id: admin.id,
                type: 'REVIEW',
                category: 'OPERATIONAL',
                signal: 'NEEDS_REVIEW',
                title: 'Action Required: Commission Needs Review',
                message: `An updated commission requires review. Reason: ${data.review_reason}`,
                link_target: '/admin/comp-review'
            }, client);
        }
    }

    return updated;
}

// ═══════════════════════════════════════════════════════
// GET BY POLICY — for recalculation lookups
// ═══════════════════════════════════════════════════════

export async function getCommissionByPolicyId(client: PoolClient, policyId: string): Promise<CommissionDto | null> {
    const { rows } = await client.query(
        `SELECT ${COMMISSION_INTERNAL_PROJECTION} FROM policy_commissions WHERE policy_id = $1 LIMIT 1`,
        [policyId]
    );
    return (rows[0] as CommissionDto) || null;
}

// ═══════════════════════════════════════════════════════
// EXISTING OPERATIONS — preserved
// ═══════════════════════════════════════════════════════

export async function updateCommission(client: PoolClient, id: string, data: UpdateCommissionInput): Promise<CommissionDto> {
    const updates: string[] = [];
    const values: any[] = [id];
    let idx = 2;

    if (data.status) { updates.push(`commission_status = $${idx++}`); values.push(data.status); }
    if (data.agent_commission_amount !== undefined) { updates.push(`agent_commission_amount = $${idx++}`); values.push(data.agent_commission_amount); }
    if (data.paid_commission !== undefined) { updates.push(`paid_commission = $${idx++}`); values.push(data.paid_commission); }
    if (data.carrier_statement_date !== undefined) { updates.push(`carrier_statement_date = $${idx++}`); values.push(data.carrier_statement_date); }
    if (data.comp_status) { updates.push(`comp_status = $${idx++}`); values.push(data.comp_status); }
    if (data.review_reason !== undefined) { updates.push(`review_reason = $${idx++}`); values.push(data.review_reason); }
    if (data.payment_notes !== undefined) { updates.push(`payment_notes = $${idx++}`); values.push(data.payment_notes); }
    if (data.commission_source) { updates.push(`commission_source = $${idx++}`); values.push(data.commission_source); }
    
    updates.push(`updated_at = NOW()`);
    
    if (updates.length === 1) throw new Error("No fields provided for Commission update.");

    const { rows } = await client.query(`UPDATE policy_commissions SET ${updates.join(', ')} WHERE id = $1 RETURNING ${COMMISSION_INTERNAL_PROJECTION};`, values);
    return rows[0] as CommissionDto;
}

export async function getCommissionById(client: PoolClient, id: string): Promise<CommissionDto | null> {
    const { rows } = await client.query(`SELECT ${COMMISSION_INTERNAL_PROJECTION} FROM policy_commissions WHERE id = $1`, [id]);
    return (rows[0] as CommissionDto) || null;
}

export async function fetchCommissionsList(client: PoolClient, filters: CommissionListFilters) {
    const offset = (filters.page - 1) * filters.pageSize;
    
    let queryClause = `WHERE 1=1 `;
    const values: any[] = [];
    let idx = 1;

    // Exclude test/stub data from production views
    queryClause += `AND (pc.is_test_data IS NULL OR pc.is_test_data = false) AND p.policy_number NOT LIKE 'TEST-%' `;

    if (filters.status) { queryClause += `AND pc.commission_status = $${idx++} `; values.push(filters.status); }
    if (filters.compStatus) { queryClause += `AND pc.comp_status = $${idx++} `; values.push(filters.compStatus); }
    if (filters.agentId) { queryClause += `AND pc.agent_id = $${idx++} `; values.push(filters.agentId); }

    if ((filters as any).agentIds && (filters as any).agentIds.length > 0) {
        const placeholders = (filters as any).agentIds.map((_: any, i: number) => `$${idx + i}`).join(', ');
        queryClause += `AND pc.agent_id IN (${placeholders}) `;
        values.push(...(filters as any).agentIds);
        idx += (filters as any).agentIds.length;
    }

    if (filters.policyId) { queryClause += `AND pc.policy_id = $${idx++} `; values.push(filters.policyId); }
    if (filters.previousCarrier) { queryClause += `AND COALESCE(pc_carrier.name, 'Unknown') ILIKE $${idx++} `; values.push(`%${filters.previousCarrier}%`); }
    if (filters.campaign) { queryClause += `AND l.raw_source_data->>'utm_campaign' ILIKE $${idx++} `; values.push(`%${filters.campaign}%`); }

    if (filters.period && filters.period !== 'ALL_TIME') {
        const dateCol = `COALESCE(pc.carrier_statement_date, pc.created_at::date)`;
        if (filters.period === 'DAY') queryClause += `AND ${dateCol} >= CURRENT_DATE `;
        if (filters.period === 'WEEK') queryClause += `AND ${dateCol} >= date_trunc('week', current_date) `;
        if (filters.period === 'MONTH') queryClause += `AND ${dateCol} >= date_trunc('month', current_date) `;
        if (filters.period === 'YEAR') queryClause += `AND ${dateCol} >= date_trunc('year', current_date) `;
    }

    // Capture global summary for the admin metric cards across the filtered set unpaginated
    const summaryQuery = `
        SELECT 
            COALESCE(SUM(pc.estimated_annual_premium), 0) as total_ap,
            COALESCE(SUM(pc.agency_gross_commission), 0) as total_gross,
            COALESCE(SUM(CASE WHEN pc.commission_status = 'PENDING' THEN pc.agent_commission_amount ELSE 0 END), 0) as total_pending_commission,
            COALESCE(SUM(pc.agent_commission_amount), 0) as total_commission,
            COALESCE(SUM(pc.agency_net_override_spread), 0) as total_net_margin,
            COALESCE(SUM(CASE WHEN pc.commission_status = 'PAID' THEN pc.paid_commission ELSE 0 END), 0) as total_paid,
            COALESCE(SUM(CASE WHEN pc.commission_status = 'POST_DATED' THEN COALESCE(NULLIF(pc.paid_commission, 0), pc.agent_commission_amount) ELSE 0 END), 0) as total_post_dated,
            COALESCE(SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' AND pc.paid_commission > 0 THEN pc.paid_commission ELSE 0 END), 0) as agent_clawbacks,
            COALESCE(SUM(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN pc.estimated_annual_premium ELSE 0 END), 0) as cancelled_ap,
            COUNT(CASE WHEN pc.commission_status = 'CHARGEBACK' THEN 1 END) as chargeback_count,
            COUNT(CASE WHEN pc.commission_status = 'CHARGEBACK' AND pc.comp_status = 'NEEDS_REVIEW' THEN 1 END) as chargeback_needs_review_count,
            COUNT(CASE WHEN p.status = 'PENDING_OPS_VERIFICATION' THEN 1 END) as pending_ops_count,
            COUNT(CASE WHEN pc.comp_status = 'NEEDS_REVIEW' THEN 1 END) as needs_review_count,
            0 as missing_amount_count
        FROM policy_commissions pc
        LEFT JOIN policies p ON pc.policy_id = p.id
        LEFT JOIN applications a ON p.application_id = a.id
        LEFT JOIN leads l ON a.lead_source_id = l.id
        LEFT JOIN carriers pc_carrier ON a.previous_carrier_id = pc_carrier.id
        ${queryClause}
    `;

    const summaryResult = await client.query(summaryQuery, values);
    const summary = summaryResult.rows.length > 0 ? summaryResult.rows[0] : null;

    // Construct exactly as the DTO wants including the joins
    values.push(filters.pageSize, offset);

    const { rows } = await client.query(
        `SELECT 
            pc.*, 
            p.status as policy_status, 
            p.policy_number,
            c.first_name as client_first_name,
            c.last_name as client_last_name,
            u.first_name as agent_first_name,
            u.last_name as agent_last_name,
            COALESCE(pc_carrier.name, 'Unknown') as previous_carrier,
            l.raw_source_data->>'utm_campaign' as utm_campaign,
            COUNT(*) OVER() AS __total_count 
         FROM policy_commissions pc 
         LEFT JOIN policies p ON pc.policy_id = p.id 
         LEFT JOIN applications a ON p.application_id = a.id
         LEFT JOIN clients c ON p.client_id = c.id
         LEFT JOIN leads l ON a.lead_source_id = l.id
         LEFT JOIN users u ON pc.agent_id = u.id
         LEFT JOIN carriers pc_carrier ON a.previous_carrier_id = pc_carrier.id
         ${queryClause} ORDER BY pc.created_at ${filters.sortDir === 'asc' ? 'ASC' : 'DESC'} LIMIT $${idx} OFFSET $${idx + 1}`, 
        values
    );

    const total = rows.length > 0 ? parseInt(rows[0].__total_count, 10) : 0;
    const items = rows.map((r: any) => {
        const { __total_count, ...commission } = r;
        return commission as CommissionDto;
    });

    return { items, total, summary }; 
}
