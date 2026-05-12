import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommissionStatusService } from '@/lib/services/commission-status.service';

export async function GET(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const data = await CommissionStatusService.getCommissionStatusHistory(user, params.id);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message || 'Internal error' }, { status: e.status || 500 });
    }
}