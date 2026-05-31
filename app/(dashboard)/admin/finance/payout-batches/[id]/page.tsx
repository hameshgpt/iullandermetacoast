import Link from 'next/link';
import { PayoutBatchDetail } from '@/components/finance/PayoutBatchDetail';
import { ArrowLeft } from 'lucide-react';

export default function PayoutBatchDetailPage({ params }: { params: { id: string } }) {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <div>
                <div className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                    <Link href="/admin/payroll" className="text-brand-accent hover:underline">Payroll</Link>
                    <span>/</span>
                    <Link href="/admin/finance/payout-batches" className="text-brand-accent hover:underline">Payout Batches</Link>
                    <span>/</span>
                    <span className="text-slate-700">Detail</span>
                </div>
                <Link
                    href="/admin/finance/payout-batches"
                    className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 transition-colors mt-1"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Payout Batches
                </Link>
            </div>
            <PayoutBatchDetail batchId={params.id} />
        </div>
    );
}
