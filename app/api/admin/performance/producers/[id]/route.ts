import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PerformanceScorecardService, WindowType } from '@/lib/services/performance-scorecard.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        const { searchParams } = new URL(request.url);
        const windowType = searchParams.get('window_type') || 'MTD';
        const data = await PerformanceScorecardService.getProducerScorecardDetail(user, params.id, {}, 'GLOBAL', windowType as WindowType);
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}