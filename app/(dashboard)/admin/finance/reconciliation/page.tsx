import Link from 'next/link';
import { ReconciliationTable } from '@/components/finance/ReconciliationTable';
import { ArrowLeft } from 'lucide-react';

export default function ReconciliationPage() {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <div>
                <div className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                    <Link href="/admin/payroll" className="text-brand-accent hover:underline">Payroll</Link>
                    <span>/</span>
                    <span className="text-slate-700">Reconciliation</span>
                </div>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Cash Reconciliation Workbench</h1>
                        <p className="text-muted-foreground mt-2">
                            Resolve variances, short pays, and unmatched disbursements.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Link
                            href="/admin/payroll"
                            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back to Payroll
                        </Link>
                        <Link
                            href="/admin/finance/statements/carriers"
                            className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-md bg-brand-navy text-white hover:bg-brand-navy/90 transition-colors"
                        >
                            Import Carrier Statement
                        </Link>
                    </div>
                </div>
            </div>
            
            <ReconciliationTable />
        </div>
    );
}
