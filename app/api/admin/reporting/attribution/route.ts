import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { fetchAttributionPerformanceReport } from '@/lib/repositories/attribution.repo';
import { pool } from '@/lib/db/pool';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const period = searchParams.get('period') as any;
        const dateBasis = searchParams.get('dateBasis') as any;
        const campaign = searchParams.get('campaign') || undefined;
        const previousCarrier = searchParams.get('previousCarrier') || undefined;

        const client = await pool.connect();
        try {
            const report = await fetchAttributionPerformanceReport(client, {
                period: period || 'ALL_TIME',
                dateBasis: dateBasis || 'LEAD_CREATED',
                campaign,
                previousCarrier
            });

            return NextResponse.json({ ok: true, data: report });
        } finally {
            client.release();
        }
    } catch (error: any) {
        console.error('[/api/admin/reporting/attribution] Error:', error);
        return NextResponse.json({ ok: false, error: 'Failed to generate attribution report' }, { status: 500 });
    }
}
