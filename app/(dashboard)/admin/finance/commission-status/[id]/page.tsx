import { CommissionStatusHistoryTable } from '@/components/finance/CommissionStatusHistoryTable';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function CommissionStatusDetailPage({ params }: { params: { id: string } }) {
    const user = await requireUser();
    if (user.role !== 'ADMIN' && user.role !== 'OPS') {
        redirect('/');
    }

    return (
        <div className="p-8 max-w-5xl mx-auto">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-100">Commission Record Detail</h1>
                    <p className="text-slate-400 mt-1">ID: {params.id}</p>
                </div>
            </div>
            
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 mb-8">
                <h3 className="text-lg font-semibold text-slate-100 mb-4 border-b border-slate-800 pb-2">Status Audit Ledger</h3>
                <CommissionStatusHistoryTable policyCommissionId={params.id} />
            </div>
        </div>
    );
}
