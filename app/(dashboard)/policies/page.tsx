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
import { PolicyForm } from '@/components/policies/policy-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { hasCapability, useUser } from '@/hooks/use-user';
import { Badge } from '@/components/ui/badge'; 

export default function PoliciesListPage() {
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
        queryKey: queryKeys.policies.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/policies?${params.toString()}`);
        }
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Carrier', accessorKey: 'carrier', className: 'text-slate-900 font-semibold' },
        { header: 'Policy No.', cell: (r) => <span className="font-mono text-xs uppercase text-slate-600 tracking-wider font-semibold">{r.policy_number}</span> },
        { header: 'Status', cell: (r) => (
            <Badge variant={
                r.status === 'IN_FORCE' ? 'active' :
                r.status === 'CANCELLED' || r.status === 'LAPSED' ? 'issue' :
                'pending'
            }>
                {r.status}
            </Badge>
        )},
        { header: 'Agent', cell: (r) => <Link href={`/applications?agentId=${r.agent_id}`} className="font-mono text-xs text-blue-600 hover:underline">{r.agent_id.split('-')[0]}</Link> },
        { header: 'Application ID', cell: (r) => <span className="font-mono text-xs text-slate-400">{r.application_id.split('-')[0]}</span> },
        { header: 'Issued', cell: (r) => <span className="text-slate-500 text-sm font-mono">{r.issue_date ? new Date(r.issue_date).toLocaleDateString() : '—'}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const policies = response?.data?.items || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Policies Repository" 
                subtitle="Issued carrier policies tracking status and origin Application assignments."
                actions={
                    isOps && (
                        <button 
                            onClick={() => setIsCreateOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate"
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Provision Direct Policy
                        </button>
                    )
                }
            />

            <FilterBar 
                searchPlaceholder="Search policies... (Not implemented in backend)"
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Pending', value: 'PENDING' },
                            { label: 'In Force', value: 'IN_FORCE' },
                            { label: 'Cancelled', value: 'CANCELLED' },
                            { label: 'Lapsed', value: 'LAPSED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={policies}
                columns={columns}
                isLoading={isLoading}
                // Detail pages usually absent natively unless explicitly complex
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
                    title="Provision Direct Policy"
                >
                    <div className="p-4 mb-4 text-sm text-amber-800 bg-amber-50 rounded-md border border-amber-200">
                        <strong>Warning:</strong> Missing application IDs will fail DB foreign key bindings explicitly mapping accurately.
                    </div>
                    <PolicyForm 
                        onSuccess={() => setIsCreateOpen(false)} 
                        onCancel={() => setIsCreateOpen(false)} 
                    />
                </SidePanel>
            )}
        </div>
    );
}
