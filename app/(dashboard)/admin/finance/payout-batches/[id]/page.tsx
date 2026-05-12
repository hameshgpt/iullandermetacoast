import { PayoutBatchDetail } from '@/components/finance/PayoutBatchDetail';

export default function PayoutBatchDetailPage({ params }: { params: { id: string } }) {
    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <PayoutBatchDetail batchId={params.id} />
        </div>
    );
}
