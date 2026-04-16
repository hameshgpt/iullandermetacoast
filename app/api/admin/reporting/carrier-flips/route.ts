import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getCarrierFlipAnalytics, CarrierFlipFilters } from '@/lib/repositories/carrier-flips.repo';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        // Uses identical authorization logic to existing intercept reports
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);

        const filters: CarrierFlipFilters = {
            period: (searchParams.get('period') as any) || 'ALL_TIME',
            dateBasis: (searchParams.get('dateBasis') as any) || 'APPLICATION_SUBMITTED',
            previousCarrier: searchParams.get('previousCarrier') || undefined,
            newCarrier: searchParams.get('newCarrier') || undefined,
            agentId: searchParams.get('agentId') || undefined,
            productType: searchParams.get('productType') || undefined,
            policyStatus: searchParams.get('policyStatus') || undefined,
            commissionStatus: searchParams.get('commissionStatus') || undefined
        };

        const report = await getCarrierFlipAnalytics(filters);
        
        return NextResponse.json({ ok: true, data: report });
    } catch (error: any) {
        console.error('[/api/admin/reporting/carrier-flips] Error:', error);
        return NextResponse.json({ ok: false, error: 'Failed to generate carrier flip report' }, { status: 500 });
    }
}
