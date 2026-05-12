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
            pc.organization_user_comp_rule_id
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
