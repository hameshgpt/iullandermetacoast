import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService } from '@/lib/services/performance-scorecard.service';

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        const payload = await request.json();
        const data = await PerformanceScorecardService.updatePerformanceStandardSet(user, params.id, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
