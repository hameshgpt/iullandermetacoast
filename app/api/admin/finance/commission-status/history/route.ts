import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommissionStatusService } from '@/lib/services/commission-status.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            carrier_id: searchParams.get('carrier_id') || undefined,
            commission_status: searchParams.get('commission_status') || undefined,
            reason_code: searchParams.get('reason_code') || undefined,
            created_after: searchParams.get('created_after') || undefined,
            created_before: searchParams.get('created_before') || undefined,
        };
        const data = await CommissionStatusService.listCommissionStatusHistory(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message || 'Internal error' }, { status: e.status || 500 });
    }
}