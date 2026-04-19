import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getAgentPerformanceRankings } from '@/lib/services/performance.service';

export const dynamic = 'force-dynamic';


export async function GET(request: Request) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'MANAGER', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized bounds', code: 'UNAUTHORIZED' }}, { status: 403 });
        }
        const { searchParams } = new URL(request.url);
        
        const dateFrom = searchParams.has('dateFrom') ? parseInt(searchParams.get('dateFrom')!) : undefined;
        const dateTo = searchParams.has('dateTo') ? parseInt(searchParams.get('dateTo')!) : undefined;

        const rankings = await getAgentPerformanceRankings(user, dateFrom, dateTo);

        return NextResponse.json({ ok: true, data: rankings });
    } catch (error: any) {
        console.error('Agent Performance Sync Error:', error.message);
        if (error.message.includes('Unauthorized')) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } }, { status: 401 });
        }
        return NextResponse.json({ ok: false, error: { message: (error.code ? error.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}