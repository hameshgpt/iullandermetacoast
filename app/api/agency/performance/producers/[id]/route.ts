import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService, WindowType } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') return NextResponse.json({ ok: false }, { status: 403 });
        const { searchParams } = new URL(request.url);
        const windowType = searchParams.get('window_type') || 'MTD';
        
        // Ensure they have access to this producer by fetching the whole downline list and verifying existence
        const producers = await PerformanceScorecardService.getProducerScorecards(user, {}, 'ORG_DOWNLINE', windowType as WindowType);
        const data = producers.find(p => p.grouping_id === params.id);
        
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}