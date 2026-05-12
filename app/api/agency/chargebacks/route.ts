import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const { searchParams } = new URL(request.url);
        const filters = { status: searchParams.get('status'), agent_id: searchParams.get('agent_id') };
        
        const data = await ChargebackAccountingService.listChargebackCases(user, filters, 'ORG_DOWNLINE');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}