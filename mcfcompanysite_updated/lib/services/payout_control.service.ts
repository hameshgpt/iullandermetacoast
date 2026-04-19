import { PoolClient } from 'pg';
import { AppUser, withDbSessionContext } from '../db/with-db-session';
import { ApiErrorResponse, AppErrorCodes } from '../validators/shared';
import { z } from 'zod';

export const adminPayoutTransitSchema = z.object({
    status: z.enum(['POST_DATED', 'PAID', 'CHARGEBACK', 'PENDING']),
    reason: z.string().trim().optional(),
    paid_commission: z.number().finite().optional(),
    carrier_statement_date: z.string().trim().optional()
}).superRefine((data, ctx) => {
    if (data.status === 'CHARGEBACK' && (!data.reason || data.reason.trim() === '')) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'A justification reason is strictly required when transitioning to CHARGEBACK.'
        });
    }
    if (data.status === 'PAID') {
        const hasValidAmount = data.paid_commission !== undefined && data.paid_commission > 0;
        const hasValidDate = data.carrier_statement_date !== undefined && data.carrier_statement_date !== '' && !isNaN(Date.parse(data.carrier_statement_date));
        
        if (!hasValidAmount) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PAID transition requires a valid explicit positive paid_commission.' });
        }
        if (!hasValidDate) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PAID transition requires a valid explicit carrier_statement_date.' });
        }
    }
});

export type AdminPayoutTransitInput = z.infer<typeof adminPayoutTransitSchema>;

export async function adminUpdatePayoutStatus(
    user: AppUser,
    commissionId: string,
    payload: AdminPayoutTransitInput
) {
    if (user.role !== 'ADMIN') {
        throw new ApiErrorResponse('Only ADMIN users can manually transition payout statuses.', AppErrorCodes.FORBIDDEN, 403);
    }

    return await withDbSessionContext(user, async (client) => {
        // CONCURRENCY SAFETY: Load and exclusively lock the row
        const { rows: lockRows } = await client.query(
            `SELECT * FROM policy_commissions WHERE id = $1 FOR UPDATE`,
            [commissionId]
        );

        if (lockRows.length === 0) {
            throw new ApiErrorResponse('Commission record not found', AppErrorCodes.VALIDATION_ERROR, 404);
        }

        const commission = lockRows[0];
        const oldStatus = commission.commission_status;
        const newStatus = payload.status;
        
        // NO-OP BEHAVIOR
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
            // Treat violations on locked row as concurrency conflicts or invalid requests
            throw new ApiErrorResponse(`Forbidden transition: Cannot manually move from ${oldStatus} to ${newStatus}.`, AppErrorCodes.VALIDATION_ERROR, 409);
        }

        // ═══════════════════════════════════════════════════════
        // EXECUTION DEPLOYMENT
        // ═══════════════════════════════════════════════════════

        // Preserve historic fields during chargeback
        // Do not wipe out paid_commission. It is historically true it was placed.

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

        // Core Truth Layer synchronization:
        // Ensure policies reflect the terminal state natively using PG strictly validated ENUM 'CANCELLED'.
        if (newStatus === 'CHARGEBACK') {
            await client.query(`UPDATE policies SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1`, [commission.policy_id]);
        }

        // Native System Audit Logging - Complete Payload Structure
        await client.query(
            `INSERT INTO audit_logs (user_id, action_type, entity_type, entity_id, old_values, new_values, source)
             VALUES ($1, 'UPDATE_COMMISSION_STATUS', 'COMMISSION', $2, $3, $4, 'UI_ADMIN')`,
            [
                user.id,
                commissionId,
                JSON.stringify({ 
                    commission_status: oldStatus,
                    paid_commission: parseFloat(commission.paid_commission) || 0,
                    carrier_statement_date: commission.carrier_statement_date
                }),
                JSON.stringify({ 
                    commission_status: newStatus, 
                    reason: payload.reason, 
                    ...updatedFields 
                })
            ]
        );

        return rows[0];
    });
}
