import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { pacingQuerySchema } from '@/lib/validators/pacing';
import { fetchPacingMetrics } from '@/lib/repositories/pacing.repo';
import { withDbSessionContext } from '@/lib/db/with-db-session';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';
import { evaluatePacingAutomations } from '@/lib/services/automation.service';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS', 'MANAGER']);

        const { searchParams } = new URL(req.url);
        const parseResult = pacingQuerySchema.safeParse(Object.fromEntries(searchParams));
        
        if (!parseResult.success) {
            return NextResponse.json<ApiError>({ 
                ok: false, 
                error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid pacing filters', details: parseResult.error.flatten() } 
            }, { status: 400 });
        }

        const data = await withDbSessionContext(user, async (client) => {
            const metrics = await fetchPacingMetrics(client, parseResult.data);
            
            // Execute automated Manager triggers smoothly passively correctly safely returning boundaries natively
            await evaluatePacingAutomations(client, user, metrics.agentPacing).catch(e => console.error('[Automation Fault]', e));

            return metrics;
        });

        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}