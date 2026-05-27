import Link from 'next/link';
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
                <Link
                    href="/admin/finance/statements/carriers"
                    className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md bg-brand-navy text-white hover:bg-brand-navy/90 transition-colors"
                >
                    Import Carrier Statement
                </Link>
            </div>
            
            <ReconciliationTable />
        </div>
    );
}
