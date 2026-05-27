import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getCompRuleGapReportService } from '@/lib/services/comp-review.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();

        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
             return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const report = await getCompRuleGapReportService();

        return NextResponse.json({ ok: true, report });
    } catch (e: any) {
        console.error('Admin Comp Review Gap Report GET error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
