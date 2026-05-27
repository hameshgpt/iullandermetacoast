import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getCompReviewDetailService } from '@/lib/services/comp-review.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const detail = await getCompReviewDetailService(params.id);
        if (!detail) {
            return NextResponse.json({ ok: false, error: { message: 'Not found', code: 'NOT_FOUND' } }, { status: 404 });
        }

        return NextResponse.json({ ok: true, detail });
    } catch (e: any) {
        console.error('Admin Comp Review Detail GET error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
