import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PayrollRepo } from '@/lib/repositories/payroll.repo';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const dashboard = await PayrollRepo.getPayrollDashboard();
        return NextResponse.json({ ok: true, data: dashboard });
    } catch (error: any) {
        console.error('Payroll summary error:', error);
        return NextResponse.json({ ok: false, error: error.message }, { status: error?.statusCode || 500 });
    }
}
