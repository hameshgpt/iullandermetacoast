import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { withDbSessionContext } from '@/lib/db/with-db-session';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';
import { writeAuditLog } from '@/lib/audit/write-audit-log';
import { dispatchRoleNotification } from '@/lib/services/notifications.service';
import { z } from 'zod';

export const dynamic = 'force-dynamic';


const goalUpdateSchema = z.object({
    agentId: z.string().uuid(),
    monthly_commission_goal: z.number().min(1).max(1000000)
});

export async function PATCH(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS', 'MANAGER']);

        const body = await req.json();
        const parseResult = goalUpdateSchema.safeParse(body);
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid goal bounds parameters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const { agentId, monthly_commission_goal } = parseResult.data;

        const data = await withDbSessionContext(user, async (client) => {
            // Retrieve legacy goal strictly for precise Audit Logging
            const { rows: legacy } = await client.query('SELECT monthly_commission_goal FROM users WHERE id = $1', [agentId]);
            if (!legacy || legacy.length === 0) throw new Error('Agent identity missing or disconnected.');
            
            const oldGoal = legacy[0].monthly_commission_goal || 10000; // 10k literal fallback map

            // Fire authoritative Update 
            await client.query(
                `UPDATE users SET monthly_commission_goal = $1 WHERE id = $2`,
                [monthly_commission_goal, agentId]
            );

            // Record transaction natively without duplications enforcing unified telemetry
            await writeAuditLog(
                client, 
                user.id, 
                'GOAL_UPDATED', 
                'USER', 
                agentId, 
                { monthly_commission_goal: Number(oldGoal) }, 
                { monthly_commission_goal: monthly_commission_goal }, 
                'UI_ADMIN'
            );

            // Trigger active management alert distribution cleanly
            await dispatchRoleNotification(client, ['ADMIN', 'OPS', 'MANAGER'], {
                category: 'MANAGEMENT',
                signal: 'GOAL_UPDATED',
                title: 'Target Calibration Adjusted',
                message: `An operator updated commission expectations from $${Number(oldGoal).toLocaleString()} to $${monthly_commission_goal.toLocaleString()}.`,
                link_target: `/admin/performance-intelligence`,
                idempotency_key: `GOAL_UPDATED:${agentId}:${Date.now()}` // Guarantees distinct execution bounds without blocking future edits
            });

            return { agentId, newGoal: monthly_commission_goal };
        });

        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}