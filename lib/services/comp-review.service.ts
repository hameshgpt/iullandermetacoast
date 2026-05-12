import { pool } from '@/lib/db/pool';
import { fetchCompReviewQueue, logCompReviewAction, dismissReviewItem, CompReviewFilters } from '../repositories/comp-review.repo';
import { calculateCompensation, CompensationInput } from './compensation.engine';
import { calculateAgeFromDob } from './compensation.engine';

export async function getCompReviewQueueService(filters: CompReviewFilters, scopedOrganizationId?: string) {
    const client = await pool.connect();
    try {
        return await fetchCompReviewQueue(client, filters, scopedOrganizationId);
    } finally {
        client.release();
    }
}

export async function forceRecalculateCommissionService(
    commissionId: string,
    actorId: string,
    note: string,
    scopedOrganizationId?: string
) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        // Temporarily allow immutable snapshot fields to be updated for admin repair
        await client.query("SET LOCAL mcf.admin_bypass = 'true'");

        // 1. Fetch current commission and policy context
        const { rows: commRows } = await client.query(`
            SELECT pc.id, pc.policy_id, pc.organization_id, pc.review_reason,
                   p.annual_premium, p.agent_id, a.carrier_id, a.product_type, a.term_years, a.product_variant,
                   c.encrypted_dob, c.date_of_birth, u.contract_level, u.role
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            JOIN clients c ON p.client_id = c.id
            JOIN users u ON p.agent_id = u.id
            WHERE pc.id = $1
        `, [commissionId]);

        if (!commRows.length) throw new Error("Commission record not found.");
        const ctx = commRows[0];

        // Scope validation
        if (scopedOrganizationId && ctx.organization_id !== scopedOrganizationId) {
            throw new Error("Cannot recalculate commission outside your organization scope.");
        }

        const oldReviewReason = ctx.review_reason;

        // 2. Re-run calc
        const age = ctx.date_of_birth ? calculateAgeFromDob(ctx.date_of_birth) : null;
        
        const input: CompensationInput = {
            policy_id: ctx.policy_id,
            carrier_id: ctx.carrier_id,
            product_type: ctx.product_type,
            annual_premium: Number(ctx.annual_premium),
            agent_id: ctx.agent_id,
            organization_id: ctx.organization_id,
            agent_role: ctx.role || 'AGENT',
            agent_contract_level: Number(ctx.contract_level) || 100,
            client_age: age,
            term_years: ctx.term_years,
            product_variant: ctx.product_variant,
            business_date: new Date() // recalcs effectively happen "now" but could use policy submission_date if needed
        };

        const result = await calculateCompensation(client, input);

        // 3. Persist the new values using admin_bypass
        await client.query(`
            UPDATE policy_commissions
            SET 
                comp_status = $2,
                review_reason = $3,
                agency_comp_percent = $4,
                agency_gross_commission = $5,
                agent_payout_class = $6,
                agent_commission_percent = $7,
                agent_advance_months = $8,
                agent_commission_amount = $9,
                agency_net_override_spread = $10,
                calc_version = $11,
                
                organization_contract_id = $12,
                organization_user_comp_rule_id = $13,
                snapshot_top_contract_percent = $14,
                snapshot_allowed_agency_retention_percent = $15,
                snapshot_payout_percent = $16,
                snapshot_contract_assignment_type = $17,
                snapshot_payout_role = $18,
                snapshot_organization_id = $19,
                updated_at = NOW()
            WHERE id = $1
        `, [
            commissionId, 
            result.comp_status, 
            result.review_reason,
            result.agency_comp_percent, 
            result.agency_gross_commission,
            result.agent_payout_class, 
            result.agent_commission_percent, 
            result.agent_advance_months,
            result.agent_commission_amount, 
            result.agency_net_override_spread,
            result.calc_version,

            result.organization_contract_id,
            result.organization_user_comp_rule_id,
            result.snapshot_top_contract_percent,
            result.snapshot_allowed_agency_retention_percent,
            result.snapshot_payout_percent,
            result.snapshot_contract_assignment_type,
            result.snapshot_payout_role,
            result.snapshot_organization_id
        ]);

        // 4. Log the action
        const resolutionStatus = result.comp_status;
        
        await logCompReviewAction(
            client, commissionId, ctx.policy_id, ctx.organization_id, 
            'RECALCULATED', resolutionStatus, actorId, note, result.review_reason
        );

        await client.query('COMMIT');
        
        return {
            success: true,
            resolutionStatus,
            newReason: result.review_reason,
            oldReason: oldReviewReason
        };
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}

export async function dismissReviewItemService(
    commissionId: string,
    actorId: string,
    note: string,
    scopedOrganizationId?: string
) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        // Scope validation to make sure the user can dismiss this org's item
        const { rows } = await client.query(`SELECT organization_id FROM policy_commissions WHERE id = $1`, [commissionId]);
        if (!rows.length) throw new Error("Not found");
        const orgId = rows[0].organization_id;
        
        if (scopedOrganizationId && orgId !== scopedOrganizationId) {
            throw new Error("Cannot dismiss items outside your organization scope.");
        }

        // we temporarily need admin_bypass because we are changing comp_status (which might not be strictly blocked, but safe)
        await client.query("SET LOCAL mcf.admin_bypass = 'true'");
        await dismissReviewItem(client, commissionId, orgId, actorId, note);
        
        await client.query('COMMIT');
        return { success: true };
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}
