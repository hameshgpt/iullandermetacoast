import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { PayrollRepo } from '@/lib/repositories/payroll.repo';

export async function GET() {
    try {
        const user = await requireUser();

        const commissions = await PayrollRepo.getAgentPaidCommissions(user.id);

        return NextResponse.json({
            ok: true,
            data: commissions,
            meta: { total: commissions.length }
        });
    } catch (error: any) {
        if (error?.statusCode === 401 || error?.statusCode === 403) {
            return NextResponse.json({ ok: false, error: error.message }, { status: error.statusCode });
        }
        console.error('Paid commissions error:', error);
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
}
