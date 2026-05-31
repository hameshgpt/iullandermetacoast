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
        const batchId = searchParams.get('batch_id');
        const format = searchParams.get('format') || 'csv';
        const type = searchParams.get('type') || 'summary'; // 'summary' or 'detail'

        if (!batchId) {
            return NextResponse.json({ ok: false, error: 'batch_id is required' }, { status: 400 });
        }

        const isSummary = type === 'summary';
        const data = isSummary
            ? await PayrollRepo.getWireSummaryData(batchId)
            : await PayrollRepo.getWireDetailData(batchId);

        if (format === 'csv') {
            const summaryHeaders = [
                'agent_name', 'agent_email', 'wire_amount',
                'pay_period_start', 'pay_period_end',
                'batch_id', 'batch_status',
                'payment_reference', 'notes'
            ];
            const detailHeaders = [
                'agent_name', 'agent_email', 'client', 'carrier',
                'policy_number', 'annual_premium', 'commission_amount',
                'pay_period_start', 'pay_period_end',
                'batch_id', 'batch_status',
                'payment_reference', 'notes'
            ];

            const headers = isSummary ? summaryHeaders : detailHeaders;
            let csv = headers.join(',') + '\n';
            for (const row of data) {
                const vals = headers.map(h => {
                    const v = String((row as any)[h] ?? '');
                    return v.includes(',') || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;
                });
                csv += vals.join(',') + '\n';
            }

            const filename = isSummary
                ? `payroll_wire_summary_${batchId.substring(0, 8)}.csv`
                : `payroll_detail_backup_${batchId.substring(0, 8)}.csv`;

            return new NextResponse(csv, {
                headers: {
                    'Content-Type': 'text/csv',
                    'Content-Disposition': `attachment; filename="${filename}"`,
                },
            });
        }

        return NextResponse.json({ ok: true, type, data });
    } catch (error: any) {
        console.error('Payroll export error:', error);
        return NextResponse.json({ ok: false, error: error.message }, { status: error?.statusCode || 500 });
    }
}
