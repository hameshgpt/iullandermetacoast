import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ExceptionOpsService } from '@/lib/services/exception-ops.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            target_entity_type: searchParams.get('target_entity_type') || undefined,
            target_entity_id: searchParams.get('target_entity_id') || undefined,
            repair_type: searchParams.get('repair_type') || undefined,
            status: searchParams.get('status') || undefined,
            created_after: searchParams.get('created_after') || undefined,
            created_before: searchParams.get('created_before') || undefined
        };

        const data = await ExceptionOpsService.listRepairHistory(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) {
            return NextResponse.json({ ok: false, error: e.message, code: e.code }, { status: e.status });
        }
        return NextResponse.json({ ok: false, error: e.message || 'Internal error' }, { status: e.message.includes('Forbidden') ? 403 : 500 });
    }
}
