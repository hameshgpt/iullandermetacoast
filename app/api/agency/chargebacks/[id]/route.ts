import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_MANAGER') {
            return NextResponse.json({ ok: false }, { status: 403 });
        }
        
        const data = await ChargebackAccountingService.getChargebackCaseDetail(user, params.id);
        if (!data) return NextResponse.json({ ok: false }, { status: 404 });
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}