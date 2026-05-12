import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { forceRecalculateCommissionService } from '@/lib/services/comp-review.service';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const note = body.note;
        
        if (!note) {
            return NextResponse.json({ ok: false, error: { message: 'Note is required', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const result = await forceRecalculateCommissionService(params.id, user.id, note);

        return NextResponse.json({ ok: true, result });
    } catch (e: any) {
        console.error('Admin Comp Review Recalculate POST error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
