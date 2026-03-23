'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { PaginationFooter } from '@/components/ui/pagination-footer';
import { SidePanel } from '@/components/ui/side-panel';
import { CommissionForm } from '@/components/commissions/commission-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { hasCapability, useUser } from '@/hooks/use-user';
import { Badge } from '@/components/ui/badge';

export default function CommissionsListPage() {
    const { data: user } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const searchParams = useSearchParams();
    const agentIdParam = searchParams.get('agentId') || undefined;

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(agentIdParam ? { agentId: agentIdParam } : {})
    };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.commissions.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/commissions?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Status', cell: (r) => (
            <Badge variant={
                r.commission_status === 'PAID' ? 'active' :
                r.commission_status === 'REJECTED' ? 'issue' :
                'info'
            }>
                {r.commission_status}
            </Badge>
        )},
        { header: 'Policy Ref', cell: (r) => <span className="font-mono text-xs uppercase text-slate-600 tracking-wider font-semibold">{r.policy_id.split('-')[0]}</span> },
        { header: 'Agent', cell: (r) => <Link href={`/applications?agentId=${r.agent_id}`} className="font-mono text-xs text-blue-600 hover:underline">{r.agent_id.split('-')[0]}</Link> },
        { header: 'Amount', cell: (r) => <span className={`font-mono font-medium ${r.commission_status === 'REJECTED' ? 'text-red-700' : 'text-slate-900'}`}>${Number(r.paid_commission || r.estimated_commission || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Statement Date', cell: (r) => <span className="text-slate-500 text-sm font-mono">{r.carrier_statement_date ? new Date(r.carrier_statement_date).toLocaleDateString() : '—'}</span> },
        { header: 'Logged', cell: (r) => <span className="text-slate-400 text-xs font-mono">{new Date(r.created_at).toLocaleString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const commissions = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    // Summary card calculations — field names match policy_commissions DB columns
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const paidMTD = commissions
        .filter((c: any) => c.commission_status === 'PAID' && new Date(c.carrier_statement_date || c.created_at) >= monthStart)
        .reduce((sum: number, c: any) => sum + Number(c.paid_commission || 0), 0);
    const pendingTotal = commissions
        .filter((c: any) => c.commission_status === 'PENDING' || c.commission_status === 'EXPECTED')
        .reduce((sum: number, c: any) => sum + Number(c.paid_commission || c.estimated_commission || 0), 0);
    const totalPaid = commissions
        .filter((c: any) => c.commission_status === 'PAID')
        .reduce((sum: number, c: any) => sum + Number(c.paid_commission || 0), 0);

    return (
        <div className="w-full">
            <EntityHeader 
                title="Earnings" 
                subtitle={user?.role === 'AGENT' ? 'Your earnings and payout history.' : 'Earnings tracking and reconciliation.'}
                actions={
                    isOps && (
                        <button 
                            onClick={() => setIsCreateOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate"
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Log Manual Statement
                        </button>
                    )
                }
            />

            {/* Summary Cards — Money Clarity */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 mt-6">
                <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-xl shadow-md p-6 text-white md:col-span-1 metric-dominant">
                    <p className="text-xs font-bold text-emerald-200 uppercase tracking-widest mb-1">Paid This Month</p>
                    <p className="text-3xl font-black tracking-tight">${paidMTD.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-amber-200 p-5">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Pending Payouts</p>
                    <p className="text-2xl font-black text-amber-700">${pendingTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-blue-200 p-5">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Total Earned</p>
                    <p className="text-2xl font-black text-blue-700">${totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Next Payout</p>
                    <p className="text-lg font-bold text-slate-700">End of Month</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Carrier settlement cycle</p>
                </div>
            </div>

            <FilterBar 
                searchPlaceholder="Search..."
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Pending', value: 'PENDING' },
                            { label: 'Confirmed Paid', value: 'PAID' },
                            { label: 'Rejected / Chargeback', value: 'REJECTED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={commissions}
                columns={columns}
                isLoading={isLoading}
                // No detail page for earnings rows
            />

            <PaginationFooter 
                page={meta.page}
                pageSize={meta.pageSize}
                total={meta.total}
                onPageChange={setPage}
            />

            {isOps && (
                <SidePanel 
                    isOpen={isCreateOpen} 
                    onClose={() => setIsCreateOpen(false)} 
                    title="Log Manual Statement"
                >
                    <div className="p-4 mb-4 text-sm text-blue-800 bg-blue-50 rounded-md border border-blue-200">
                        <strong>Notice:</strong> Carrier reconciliations usually handle this automatically. Use this form for manual exceptions only.
                    </div>
                    <CommissionForm 
                        onSuccess={() => setIsCreateOpen(false)} 
                        onCancel={() => setIsCreateOpen(false)} 
                    />
                </SidePanel>
            )}
        </div>
    );
}
