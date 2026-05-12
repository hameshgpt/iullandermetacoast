import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getCompReviewQueueService } from '@/lib/services/comp-review.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        if (!user.organization_id) {
            return NextResponse.json({ ok: false, error: { message: 'User has no primary organization', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient organization permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const reviewReason = searchParams.get('reviewReason') || undefined;
        const carrierId = searchParams.get('carrierId') || undefined;
        const agentId = searchParams.get('agentId') || undefined;

        // Force organizationId to be the user's primary organization
        const items = await getCompReviewQueueService({
            reviewReason, carrierId, agentId
        }, user.organization_id);

        return NextResponse.json({ ok: true, items });
    } catch (e: any) {
        console.error('Agency Comp Review GET error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
