import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { fetchAttributionPerformanceReport, AttributionFilters } from '@/lib/repositories/attribution.repo';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);

        const filters: AttributionFilters = {
            period: (searchParams.get('period') as any) || 'ALL_TIME',
            dateBasis: (searchParams.get('dateBasis') as any) || 'APPLICATION_SUBMITTED',
            campaign: searchParams.get('campaign') || undefined,
            previousCarrier: searchParams.get('previousCarrier') || undefined,
            agentId: searchParams.get('agentId') || undefined,
            productType: searchParams.get('productType') || undefined
        };

        const client = await pool.connect();
        try {
            const report = await fetchAttributionPerformanceReport(client, filters);
            return NextResponse.json({ ok: true, data: report });
        } finally {
            client.release();
        }
    } catch (error: any) {
        console.error('[/api/admin/reporting/intercept] Error:', error);
        return NextResponse.json({ ok: false, error: 'Failed to generate intercept report' }, { status: 500 });
    }
}
