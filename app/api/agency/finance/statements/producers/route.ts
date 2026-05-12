import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getProducerStatements } from '@/lib/services/statement.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
        }
        
        const { searchParams } = new URL(request.url);
        // Force the org filter to their organization
        const orgId = user.organization_id;
        const payPeriodId = searchParams.get('payPeriodId') || undefined;

        const statements = await getProducerStatements({ orgId, payPeriodId });
        return NextResponse.json({ ok: true, data: statements });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
