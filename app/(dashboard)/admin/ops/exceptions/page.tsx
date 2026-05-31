import { ExceptionOverviewCards } from '@/components/ops/ExceptionOverviewCards';
import { CaseExceptionsTable } from '@/components/ops/CaseExceptionsTable';
import { PayoutExceptionsTable } from '@/components/ops/PayoutExceptionsTable';
import { JobExceptionsTable } from '@/components/ops/JobExceptionsTable';
import { AutomationExceptionsTable } from '@/components/ops/AutomationExceptionsTable';
import { IntegrityExceptionsTable } from '@/components/ops/IntegrityExceptionsTable';
import { ExceptionFilters } from '@/components/ops/ExceptionFilters';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';

export default async function ExceptionsPage() {
    const user = await requireUser();
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        redirect('/');
    }

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-100">Exception Operations Hub</h1>
                <p className="text-slate-400 mt-1">Deterministic anomaly queues and operator repair surfaces.</p>
            </div>
            
            <ExceptionOverviewCards />
            
            <ExceptionFilters />
            
            <div className="space-y-12">
                <section>
                    <h2 className="text-lg font-semibold text-slate-100 mb-4 border-b border-slate-800 pb-2">Case & Pipeline Exceptions</h2>
                    <CaseExceptionsTable />
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-100 mb-4 border-b border-slate-800 pb-2">Financial & Payout Exceptions</h2>
                    <PayoutExceptionsTable />
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-100 mb-4 border-b border-slate-800 pb-2">Job & Automation Exceptions</h2>
                    <div className="space-y-6">
                        <JobExceptionsTable />
                        <AutomationExceptionsTable />
                    </div>
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-100 mb-4 border-b border-slate-800 pb-2">Data Integrity Exceptions</h2>
                    <IntegrityExceptionsTable />
                </section>
            </div>
        </div>
    );
}
