import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookValueIntelligenceService } from '@/lib/services/book-value-intelligence.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'MANAGER' && user.role !== 'AGENT' && user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        const url = new URL(request.url);
        const issue_date_to = url.searchParams.get('issue_date_to');
        const filters = { issue_date_to };

        const data = await BookValueIntelligenceService.getBookConcentrationRisk(user, filters, 'ORG_DOWNLINE');
        return NextResponse.json(data);
    } catch (error: any) {
        if (error.message === 'Forbidden') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
