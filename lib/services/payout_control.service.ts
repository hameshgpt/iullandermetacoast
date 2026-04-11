import { PoolClient } from 'pg';
import { withDbSessionContext } from '../db/with-db-session';
import { getCommissionById } from '../repositories/commissions.repo';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { z } from 'zod';

export const adminPayoutTransitSchema = z.object({
    status: z.enum(['POST_DATED', 'PAID', 'CHARGEBACK', 'PENDING']),
    reason: z.string().optional(),
    paid_commission: z.number().optional(),
    carrier_statement_date: z.string().optional()
});

export type AdminPayoutTransitInput = z.infer<typeof adminPayoutTransitSchema>;

export async function adminUpdatePayoutStatus(
    user: any,
    commissionId: string,
    payload: AdminPayoutTransitInput
) {
    if (user.role !== 'ADMIN') {
        throw new ApiErrorResponse('Only ADMIN users can manually transition payout statuses.', AppErrorCodes.FORBIDDEN, 403);
    }

    return await withDbSessionContext(user, async (client) => {
        const commission = await getCommissionById(client, commissionId);
        if (!commission) {
            throw new ApiErrorResponse('Commission record not found', AppErrorCodes.VALIDATION_ERROR, 404);
        }

        const oldStatus = commission.commission_status;
        const newStatus = payload.status;
        
        if (oldStatus === newStatus) {
            return commission;
        }

        // ═══════════════════════════════════════════════════════
        // TRANSITION MATRIX ENFORCEMENT
        // ═══════════════════════════════════════════════════════
        
        const allowedTransitions: Record<string, string[]> = {
            'PENDING': ['POST_DATED', 'PAID', 'CHARGEBACK'],
            'POST_DATED': ['PAID', 'CHARGEBACK'],
            'PAID': ['CHARGEBACK'],
            'CHARGEBACK': [] // Terminal without special bypass
        };

        if (!allowedTransitions[oldStatus]?.includes(newStatus)) {
            throw new ApiErrorResponse(`Forbidden transition: Cannot manually move from ${oldStatus} to ${newStatus}.`, AppErrorCodes.VALIDATION_ERROR, 400);
        }

        // CHARGEBACK Rule
        if (newStatus === 'CHARGEBACK' && (!payload.reason || payload.reason.trim().length === 0)) {
            throw new ApiErrorResponse(`A justification reason is required when transitioning to CHARGEBACK.`, AppErrorCodes.VALIDATION_ERROR, 400);
        }

        // Execute Update
        const updates: string[] = ['commission_status = $1', 'updated_at = NOW()'];
        const values: any[] = [newStatus, commissionId];
        let idx = 3; // $1 = status, $2 = id
        
        const updatedFields: any = {};

        if (payload.paid_commission !== undefined) {
            updates.push(`paid_commission = $${idx++}`);
            values.push(payload.paid_commission);
            updatedFields.paid_commission = payload.paid_commission;
        }

        if (payload.carrier_statement_date !== undefined) {
            updates.push(`carrier_statement_date = $${idx++}`);
            values.push(payload.carrier_statement_date);
            updatedFields.carrier_statement_date = payload.carrier_statement_date;
        }

        const { rows } = await client.query(
            `UPDATE policy_commissions SET ${updates.join(', ')} WHERE id = $2 RETURNING *`,
            values
        );

        // Native System Audit Logging
        await client.query(
            `INSERT INTO audit_logs (user_id, action_type, entity_type, entity_id, old_values, new_values, source)
             VALUES ($1, 'UPDATE_COMMISSION_STATUS', 'COMMISSION', $2, $3, $4, 'UI_ADMIN')`,
            [
                user.id,
                commissionId,
                JSON.stringify({ commission_status: oldStatus }),
                JSON.stringify({ commission_status: newStatus, reason: payload.reason, ...updatedFields })
            ]
        );

        return rows[0];
    });
}
