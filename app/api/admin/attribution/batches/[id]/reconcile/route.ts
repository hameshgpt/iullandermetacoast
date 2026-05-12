import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { AttributionTruthService } from '@/lib/services/attribution-truth.service';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const userRoleStr = (user.role || '').toUpperCase();
        if (!['ADMIN', 'OPS'].includes(userRoleStr)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }
        const data = await AttributionTruthService.reconcileSpendBatch(user, params.id);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
