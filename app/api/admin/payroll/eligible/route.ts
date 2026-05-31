import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PayrollRepo } from '@/lib/repositories/payroll.repo';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const activeOnly = searchParams.get('active_only') !== 'false';
        
        const commissions = await PayrollRepo.getEligibleCommissions(activeOnly);
        const summary = await PayrollRepo.getEligibleSummary();
        
        return NextResponse.json({
            ok: true,
            data: {
                commissions,
                total_count: activeOnly ? summary.active.count : summary.all.count,
                total_amount: activeOnly ? summary.active.amount : summary.all.amount,
                by_agent: summary.by_agent,
            }
        });
    } catch (error: any) {
        console.error('Payroll eligible error:', error);
        return NextResponse.json({ ok: false, error: error.message }, { status: error?.statusCode || 500 });
    }
}
