import { PayoutBatchTable } from '@/components/finance/PayoutBatchTable';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';

export default function PayoutBatchesPage() {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <BreadcrumbBack href="/admin/payroll" label="Back to Payroll" />

            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-100">Payout Batches</h1>
                <p className="text-slate-400 mt-2">
                    Manage operational payout runs, approve payables, and track disbursements.
                </p>
            </div>
            
            <PayoutBatchTable />
        </div>
    );
}
