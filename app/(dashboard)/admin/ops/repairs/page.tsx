import { RepairHistoryTable } from '@/components/ops/RepairHistoryTable';
import { ExceptionFilters } from '@/components/ops/ExceptionFilters';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function RepairsPage() {
    const user = await requireUser();
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        redirect('/');
    }

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Operator Repair History</h1>
                <p className="text-slate-500 mt-1">Durable audit ledger of manual state mutations and reconciliations.</p>
            </div>
            
            <ExceptionFilters isHistory={true} />
            
            <RepairHistoryTable />
        </div>
    );
}
