import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommissionStatusService } from '@/lib/services/commission-status.service';
import { ApiErrorResponse } from '@/lib/validators/shared';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const filters = {
            organization_id: searchParams.get('organization_id') || undefined,
            carrier_id: searchParams.get('carrier_id') || undefined,
            agent_id: searchParams.get('agent_id') || undefined,
            commission_status: searchParams.get('commission_status') || undefined,
            search: searchParams.get('search') || undefined,
        };

        const data = await CommissionStatusService.listCommissionStatuses(user, filters);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) return NextResponse.json({ error: e.message }, { status: e.status });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const payload = await request.json();
        const data = await CommissionStatusService.updateCommissionStatus(user, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        if (e instanceof ApiErrorResponse) return NextResponse.json({ error: e.message }, { status: e.status });
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}