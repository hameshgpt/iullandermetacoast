import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookIntelligenceAlertsService } from '@/lib/services/book-intelligence-alerts.service';

export async function GET() {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized' } }, { status: 401 });
        }

        const rules = await BookIntelligenceAlertsService.getAlertRules();
        return NextResponse.json({ ok: true, data: rules });
    } catch (e: any) {
        console.error('GET /api/book/alert-rules Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
