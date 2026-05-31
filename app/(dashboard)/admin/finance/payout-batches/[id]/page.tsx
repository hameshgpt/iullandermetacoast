import { PayoutBatchDetail } from '@/components/finance/PayoutBatchDetail';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';

export default function PayoutBatchDetailPage({ params }: { params: { id: string } }) {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <BreadcrumbBack href="/admin/finance/payout-batches" label="Back to Payout Batches" />

            <PayoutBatchDetail batchId={params.id} />
        </div>
    );
}
