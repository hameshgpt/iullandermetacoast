import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getCompReviewQueueService } from '@/lib/services/comp-review.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const organizationId = searchParams.get('organizationId') || undefined;
        const reviewReason = searchParams.get('reviewReason') || undefined;
        const carrierId = searchParams.get('carrierId') || undefined;
        const agentId = searchParams.get('agentId') || undefined;

        const items = await getCompReviewQueueService({
            organizationId, reviewReason, carrierId, agentId
        });

        return NextResponse.json({ ok: true, items });
    } catch (e: any) {
        console.error('Admin Comp Review GET error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
