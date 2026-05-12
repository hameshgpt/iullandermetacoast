import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { repairStatementLine } from '@/lib/services/financial-close.service';

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        // Only ADMIN / OPS can repair locked lines
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden. Admin explicit repair flow only.' } }, { status: 403 });
        }
        const body = await request.json();
        
        const { lineId, statementType, newPayableAmount, note } = body;
        if (!lineId || !statementType || newPayableAmount === undefined || !note) {
            return NextResponse.json({ ok: false, error: { message: 'Missing required fields for repair.' } }, { status: 400 });
        }
        
        if (typeof newPayableAmount !== 'number' || isNaN(newPayableAmount)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid newPayableAmount. Must be a valid number.' } }, { status: 400 });
        }

        if (statementType !== 'PRODUCER' && statementType !== 'AGENCY') {
            return NextResponse.json({ ok: false, error: { message: 'Invalid statementType. Must be PRODUCER or AGENCY.' } }, { status: 400 });
        }

        const result = await repairStatementLine(lineId, statementType, newPayableAmount, user.id, note);
        return NextResponse.json({ ok: true, data: result });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
