import { NextRequest, NextResponse } from 'next/server';
import { getDbHelper } from '@/lib/db';
import { fetchAttributionPerformanceReport } from '@/lib/repositories/attribution.repo';
import { getServerSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
    try {
        const session = await getServerSession(req);
        if (!session || (session.role !== 'ADMIN' && session.role !== 'OPS')) {
            return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const period = searchParams.get('period') as any;
        const dateBasis = searchParams.get('dateBasis') as any;
        const campaign = searchParams.get('campaign') || undefined;
        const previousCarrier = searchParams.get('previousCarrier') || undefined;

        const db = await getDbHelper();
        return await db.withTransaction(async (client) => {
            const report = await fetchAttributionPerformanceReport(client, {
                period: period || 'ALL_TIME',
                dateBasis: dateBasis || 'LEAD_CREATED',
                campaign,
                previousCarrier
            });

            return NextResponse.json({ ok: true, data: report });
        });
    } catch (error: any) {
        console.error('[/api/admin/reporting/attribution] Error:', error);
        return NextResponse.json({ ok: false, error: 'Failed to generate attribution report' }, { status: 500 });
    }
}
