import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PayoutOpsService } from '@/lib/services/payout-ops.service';

export async function GET(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const data = await PayoutOpsService.getPayoutBatchDetail(params.id);
        if (!data) return NextResponse.json({ ok: false, error: { message: 'Not found' } }, { status: 404 });
        
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
