import { NextResponse } from 'next/server';
import { getDashboardSummaryService } from '@/lib/services/dashboards.service';
export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = { id: 'a2111baf-2eaa-4964-9dac-04a627b4f17c', role: 'ADMIN' as any, first_name: 'John', last_name: 'Doe' };
        const data = await getDashboardSummaryService(user, { dateRange: 'mtd' } as any);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message, stack: e.stack }, { status: 500 });
    }
}
