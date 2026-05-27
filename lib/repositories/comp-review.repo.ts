import { PoolClient } from 'pg';

export type CompReviewFilters = {
    organizationId?: string;
    reviewReason?: string;
    carrierId?: string;
    agentId?: string;
};

export type CompReviewItem = {
    id: string; // policy_commission_id
    policy_id: string;
    client_name: string;
    agent_name: string;
    organization_name: string;
    carrier_name: string;
    product_type: string;
    annual_premium: string;
    review_reason: string;
    calc_version: string;
    created_at: Date;
    updated_at: Date;
    organization_contract_id?: string;
    organization_user_comp_rule_id?: string;
    agent_commission_amount?: string | null;
    paid_commission?: string | null;
    estimated_commission?: string | null;
    commission_status?: string;
    comp_status?: string;
    commission_source?: string | null;
    client_phone?: string | null;
    client_phone_normalized?: string | null;
};

export type CompReviewDetail = {
    id: string;
    policy_id: string;
    agent_commission_amount: string | null;
    paid_commission: string | null;
    estimated_commission: string | null;
    commission_status: string;
    comp_status: string;
    review_reason: string | null;
    commission_source: string | null;
    agency_comp_percent: string | null;
    agent_commission_percent: string | null;
    agent_advance_months: number | null;
    agency_gross_commission: string | null;
    agency_net_override_spread: string | null;
    organization_contract_id: string | null;
    organization_user_comp_rule_id: string | null;
    client_name: string;
    client_phone: string | null;
    client_phone_normalized: string | null;
    agent_name: string;
    agent_id: string;
    organization_name: string;
    carrier_name: string;
    product_type: string;
    annual_premium: string;
    raw_row_json: Record<string, any> | null;
    sold_sheet_paid_today: string | null;
    sold_sheet_post_date: string | null;
    sold_sheet_agency_pay_date: string | null;
    sold_sheet_notes: string | null;
    sold_sheet_commission: string | null;
    has_active_comp_rule: boolean;
};

export type CompRuleGapReportRow = {
    agent_id: string;
    agent_name: string;
    review_rows: number;
    total_ap: string;
    has_sold_commission: number;
    active_rules: number;
    missing_carriers: string[];
    missing_products: string[];
};

export async function fetchCompReviewQueue(
    client: PoolClient,
    filters: CompReviewFilters,
    scopedOrganizationId?: string
): Promise<CompReviewItem[]> {
    const conditions: string[] = ["pc.comp_status = 'NEEDS_REVIEW'", "pc.review_reason IS NOT NULL"];
    const values: any[] = [];
    let paramIdx = 1;

    // Apply org scope or explicit filter
    const effectiveOrgId = scopedOrganizationId || filters.organizationId;
    if (effectiveOrgId) {
        conditions.push(`pc.organization_id = $${paramIdx++}`);
        values.push(effectiveOrgId);
    }

    if (filters.reviewReason) {
        conditions.push(`pc.review_reason = $${paramIdx++}`);
        values.push(filters.reviewReason);
    }
    
    if (filters.carrierId) {
        conditions.push(`a.carrier_id = $${paramIdx++}`);
        values.push(filters.carrierId);
    }
    
    if (filters.agentId) {
        conditions.push(`p.agent_id = $${paramIdx++}`);
        values.push(filters.agentId);
    }

    const { rows } = await client.query(`
        SELECT 
            pc.id,
            pc.policy_id,
            cl.first_name || ' ' || cl.last_name AS client_name,
            u.first_name || ' ' || u.last_name AS agent_name,
            o.name AS organization_name,
            cr.name AS carrier_name,
            a.product_type,
            p.annual_premium,
            pc.review_reason,
            pc.calc_version,
            pc.created_at,
            pc.updated_at,
            pc.organization_contract_id,
            pc.organization_user_comp_rule_id,
            pc.agent_commission_amount,
            pc.paid_commission,
            pc.estimated_commission,
            pc.commission_status,
            pc.comp_status,
            pc.commission_source,
            cl.phone AS client_phone,
            cl.phone_normalized AS client_phone_normalized
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN clients cl ON p.client_id = cl.id
        JOIN users u ON p.agent_id = u.id
        JOIN organizations o ON pc.organization_id = o.id
        JOIN carriers cr ON a.carrier_id = cr.id
        WHERE ${conditions.join(' AND ')}
        ORDER BY pc.updated_at DESC
        LIMIT 500
    `, values);

    return rows;
}

export async function logCompReviewAction(
    client: PoolClient,
    commissionId: string,
    policyId: string | null,
    organizationId: string,
    actionType: string,
    resolutionStatus: string,
    actorUserId: string,
    note: string,
    reviewReason: string | null
): Promise<void> {
    await client.query(`
        INSERT INTO compensation_review_actions
        (policy_commission_id, policy_id, organization_id, action_type, resolution_status, actor_user_id, note, review_reason)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [commissionId, policyId, organizationId, actionType, resolutionStatus, actorUserId, note, reviewReason]);
}

export async function dismissReviewItem(
    client: PoolClient,
    commissionId: string,
    organizationId: string,
    actorId: string,
    note: string
): Promise<void> {
    // We simply mark it as 'CALCULATED' and clear review_reason, so it drops out of the queue.
    // Alternatively, we could keep it as NEEDS_REVIEW but log a DISMISSED action. 
    // Usually "dismissing" means force resolving it. Let's update it to 'CALCULATED' with a blank reason.
    const { rowCount } = await client.query(`
        UPDATE policy_commissions 
        SET review_reason = NULL,
            updated_at = NOW()
        WHERE id = $1 AND organization_id = $2 AND comp_status = 'NEEDS_REVIEW'
    `, [commissionId, organizationId]);

    if (rowCount === 0) throw new Error("Item not found or already calculated.");
    
    // Also we need policy_id to log the action
    const { rows } = await client.query(`SELECT policy_id FROM policy_commissions WHERE id = $1`, [commissionId]);
    if (rows.length > 0) {
        await logCompReviewAction(
            client, commissionId, rows[0].policy_id, organizationId, 
            'DISMISSED', 'NEEDS_REVIEW', actorId, note, null
        );
    }
}

export async function fetchCompReviewDetail(
    client: PoolClient,
    commissionId: string
): Promise<CompReviewDetail | null> {
    const { rows } = await client.query(`
        SELECT 
            pc.id, pc.policy_id, pc.agent_commission_amount, pc.paid_commission, pc.estimated_commission,
            pc.commission_status, pc.comp_status, pc.review_reason, pc.commission_source,
            pc.agency_comp_percent, pc.agent_commission_percent, pc.agent_advance_months,
            pc.agency_gross_commission, pc.agency_net_override_spread,
            pc.organization_contract_id, pc.organization_user_comp_rule_id,
            cl.first_name || ' ' || cl.last_name AS client_name,
            cl.phone AS client_phone, cl.phone_normalized AS client_phone_normalized,
            u.first_name || ' ' || u.last_name AS agent_name,
            u.id AS agent_id,
            o.name AS organization_name,
            cr.name AS carrier_name,
            a.product_type,
            p.annual_premium,
            sir.raw_row_json
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN clients cl ON p.client_id = cl.id
        JOIN users u ON p.agent_id = u.id
        JOIN organizations o ON pc.organization_id = o.id
        JOIN carriers cr ON a.carrier_id = cr.id
        LEFT JOIN sold_import_rows sir ON sir.target_policy_id = p.id
        WHERE pc.id = $1
    `, [commissionId]);

    if (!rows.length) return null;
    const row = rows[0];

    // Parse sold-sheet fields from raw_row_json
    const rawJson = row.raw_row_json || {};
    const sold_sheet_paid_today = rawJson['PAID TODAY'] ?? null;
    const sold_sheet_post_date = rawJson['Post Date'] ?? null;
    const sold_sheet_agency_pay_date = rawJson['Agency Pay Date'] ?? null;
    const sold_sheet_notes = rawJson['Notes'] ?? null;
    const sold_sheet_commission = rawJson['Commission'] ?? null;

    // Check for active comp rule
    const { rows: ruleRows } = await client.query(
        `SELECT COUNT(*) as cnt FROM organization_user_comp_rules 
         WHERE user_id = $1 AND (effective_end_date IS NULL OR effective_end_date > NOW())`,
        [row.agent_id]
    );
    const has_active_comp_rule = parseInt(ruleRows[0]?.cnt || '0', 10) > 0;

    return {
        ...row,
        sold_sheet_paid_today,
        sold_sheet_post_date,
        sold_sheet_agency_pay_date,
        sold_sheet_notes,
        sold_sheet_commission,
        has_active_comp_rule,
    };
}

export async function fetchCompRuleGapReport(
    client: PoolClient
): Promise<CompRuleGapReportRow[]> {
    const { rows } = await client.query(`
        SELECT 
            u.id as agent_id,
            u.first_name || ' ' || u.last_name AS agent_name,
            COUNT(pc.id) as review_rows,
            COALESCE(SUM(pc.estimated_annual_premium), 0)::text as total_ap,
            COUNT(pc.id) FILTER (WHERE pc.agent_commission_amount IS NOT NULL AND pc.agent_commission_amount > 0) as has_sold_commission,
            (SELECT COUNT(*) FROM organization_user_comp_rules r WHERE r.user_id = u.id AND (r.effective_end_date IS NULL OR r.effective_end_date > NOW())) as active_rules,
            array_agg(DISTINCT cr.name) as missing_carriers,
            array_agg(DISTINCT a.product_type) as missing_products
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN users u ON pc.agent_id = u.id
        JOIN carriers cr ON a.carrier_id = cr.id
        WHERE (pc.is_test_data IS NULL OR pc.is_test_data = false) AND pc.comp_status = 'NEEDS_REVIEW'
        GROUP BY u.id, u.first_name, u.last_name
        ORDER BY review_rows DESC
    `);

    return rows;
}
