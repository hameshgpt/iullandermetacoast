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
        const status = url.searchParams.get('status') || undefined;

        const data = await PayoutOpsService.listPayoutBatches({ limit, offset, status });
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
        const data = await PayoutOpsService.createPayoutBatch({
            organization_id: body.organization_id || null,
            pay_period_id: body.pay_period_id || null,
            batch_type: body.batch_type,
            title: body.title,
            description: body.description || null,
            created_by_user_id: user.id
        });

        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
