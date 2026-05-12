import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService, WindowType } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') return NextResponse.json({ ok: false }, { status: 403 });
        
        const { searchParams } = new URL(request.url);
        const filters = { 
            status: searchParams.get('status'), 
            agent_id: searchParams.get('agent_id'),
            manager_id: searchParams.get('manager_id'),
            organization_id: searchParams.get('organization_id')
        };
        const windowType = searchParams.get('window_type') || 'MTD';
        
        const data = await PerformanceScorecardService.getUnderperformanceQueue(user, filters, 'ORG_DOWNLINE', windowType as WindowType);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: e.message === 'Forbidden' ? 403 : 500 });
    }
}
