import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { resolveCompReviewAction } from '@/lib/services/comp-review.service';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { action, note, commission_amount } = body;

        if (!action || !note) {
            return NextResponse.json({ ok: false, error: { message: 'Action and note are required', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const validActions = ['SET_COMMISSION','MARK_PAID','MARK_PENDING','MARK_POST_DATED','MARK_CHARGEBACK','ADD_NOTE','RESOLVE_REVIEW'];
        if (!validActions.includes(action)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid action', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        if (action === 'SET_COMMISSION' && (commission_amount == null || commission_amount < 0)) {
            return NextResponse.json({ ok: false, error: { message: 'Valid commission amount required', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const result = await resolveCompReviewAction(params.id, user.id, action, note, commission_amount);

        return NextResponse.json({ ok: true, result });
    } catch (e: any) {
        console.error('Admin Comp Review Resolve POST error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
