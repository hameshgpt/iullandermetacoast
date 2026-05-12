import { PayoutBatchTable } from '@/components/finance/PayoutBatchTable';

export default function PayoutBatchesPage() {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Payout Batches</h1>
                    <p className="text-muted-foreground mt-2">
                        Manage operational payout runs, approve payables, and track disbursements.
                    </p>
                </div>
            </div>
            
            <PayoutBatchTable />
        </div>
    );
}
