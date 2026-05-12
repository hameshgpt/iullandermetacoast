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
        
        const body = await request.json();
        if (!body.allocations || !Array.isArray(body.allocations)) {
            return NextResponse.json({ ok: false, error: 'Invalid payload: allocations array required' }, { status: 400 });
        }

        const data = await AttributionTruthService.allocateSpendBatch(user, params.id, body.allocations);
        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
