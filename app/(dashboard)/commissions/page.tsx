'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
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

export default function CommissionsListPage() {
    const { data: user } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {})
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
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                r.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' :
                r.status === 'REJECTED' ? 'bg-red-100 text-red-800' :
                'bg-blue-100 text-blue-800'
            }`}>
                {r.status}
            </span>
        )},
        { header: 'Policy Ref', cell: (r) => <span className="font-mono text-xs uppercase text-slate-600 tracking-wider font-semibold">{r.policy_id.split('-')[0]}</span> },
        { header: 'Amount', cell: (r) => <span className={`font-mono font-medium ${r.status === 'REJECTED' ? 'text-red-700' : 'text-slate-900'}`}>${Number(r.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Statement Date', cell: (r) => <span className="text-slate-500 text-sm font-mono">{r.statement_date ? new Date(r.statement_date).toLocaleDateString() : '—'}</span> },
        { header: 'Logged', cell: (r) => <span className="text-slate-400 text-xs font-mono">{new Date(r.created_at).toLocaleString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const commissions = response?.data?.items || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Commissions Ledger" 
                subtitle="Financial tracking mapping explicit Policy statements resolving reconciliation organically."
                actions={
                    isOps && (
                        <button 
                            onClick={() => setIsCreateOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition-colors"
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Log Manual Statement
                        </button>
                    )
                }
            />

            <FilterBar 
                searchPlaceholder="Search via Policy ID... (Not implemented in backend)"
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
                // Detail pages absent natively for pure financial ledgers unless specifically complex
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
                        <strong>Notice:</strong> Carrier Reconciliations handle this naturally organically. This form is explicit override logic securely tracking manual exceptions natively.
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
