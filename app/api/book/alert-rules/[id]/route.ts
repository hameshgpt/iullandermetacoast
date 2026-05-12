import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookIntelligenceAlertsService } from '@/lib/services/book-intelligence-alerts.service';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized' } }, { status: 401 });
        }

        const updates = await request.json();
        const rule = await BookIntelligenceAlertsService.updateAlertRule(params.id, updates, user as any);
        return NextResponse.json({ ok: true, data: rule });
    } catch (e: any) {
        console.error('PATCH /api/book/alert-rules/[id] Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
