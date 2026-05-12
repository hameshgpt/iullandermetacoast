import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PayoutOpsService } from '@/lib/services/payout-ops.service';

export async function POST(req: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const body = await req.json();
        
        await PayoutOpsService.allocateDisbursement(
            params.id,
            body.payout_batch_item_id,
            body.amount,
            user.id
        );

        return NextResponse.json({ ok: true });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
