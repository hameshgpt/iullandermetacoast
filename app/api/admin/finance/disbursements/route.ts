import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PayoutOpsService } from '@/lib/services/payout-ops.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const url = new URL(req.url);
        const limit = parseInt(url.searchParams.get('limit') || '50', 10);
        const offset = parseInt(url.searchParams.get('offset') || '0', 10);
        const payout_batch_id = url.searchParams.get('payout_batch_id') || undefined;

        const data = await PayoutOpsService.listDisbursements({ limit, offset, payout_batch_id });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const body = await req.json();
        const data = await PayoutOpsService.recordDisbursement({
            organization_id: body.organization_id || null,
            payout_batch_id: body.payout_batch_id || null,
            payment_method: body.payment_method,
            reference_number: body.reference_number || null,
            external_reference: body.external_reference || null,
            paid_to_name: body.paid_to_name,
            paid_to_user_id: body.paid_to_user_id || null,
            paid_to_organization_id: body.paid_to_organization_id || null,
            gross_amount: body.gross_amount,
            paid_at: body.paid_at,
            notes: body.notes || null,
            recorded_by_user_id: user.id
        });

        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
