import { ReconciliationTable } from '@/components/finance/ReconciliationTable';

export default function ReconciliationPage() {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Cash Reconciliation Workbench</h1>
                    <p className="text-muted-foreground mt-2">
                        Resolve variances, short pays, and unmatched disbursements.
                    </p>
                </div>
            </div>
            
            <ReconciliationTable />
        </div>
    );
}
