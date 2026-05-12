import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { ChargebackAccountingService } from '@/lib/services/chargeback-accounting.service';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const { searchParams } = new URL(request.url);
        const filters = { status: searchParams.get('status'), agent_id: searchParams.get('agent_id') };
        
        const data = await ChargebackAccountingService.listChargebackCases(user, filters, 'GLOBAL');
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') return NextResponse.json({ ok: false }, { status: 403 });
        
        const payload = await request.json();
        const data = await ChargebackAccountingService.createChargebackCase(user, payload);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}