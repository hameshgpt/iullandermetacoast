const fs = require('fs');
const path = require('path');

const pages = {
    'app/(dashboard)/admin/finance/commission-status/page.tsx': `import { CommissionStatusSummaryCards } from '@/components/finance/CommissionStatusSummaryCards';
import { CommissionStatusFilters } from '@/components/finance/CommissionStatusFilters';
import { CommissionStatusTable } from '@/components/finance/CommissionStatusTable';
import { CommissionStatusHistoryTable } from '@/components/finance/CommissionStatusHistoryTable';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function CommissionStatusOpsPage() {
    const user = await requireUser();
    if (user.role !== 'ADMIN' && user.role !== 'OPS') {
        redirect('/');
    }

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-900">Commission Status Operations</h1>
                <p className="text-slate-500 mt-1">Manual carrier status review and ledger management.</p>
            </div>
            
            <CommissionStatusSummaryCards />
            
            <CommissionStatusFilters />
            
            <div className="space-y-12">
                <section>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Commission Queue</h2>
                    <CommissionStatusTable />
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Recent Status Ledger History</h2>
                    <CommissionStatusFilters isHistory={true} />
                    <CommissionStatusHistoryTable />
                </section>
            </div>
        </div>
    );
}`
};

for (const [filepath, content] of Object.entries(pages)) {
    fs.mkdirSync(path.dirname(filepath), { recursive: true });
    fs.writeFileSync(filepath, content);
    console.log('Created ' + filepath);
}
