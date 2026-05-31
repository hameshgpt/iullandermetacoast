'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DataTable, ColumnDef } from '@/components/ui/data-table';
import { FilterBar } from '@/components/ui/filter-bar';
import { PaginationFooter } from '@/components/ui/pagination-footer';
import { SidePanel } from '@/components/ui/side-panel';
import { ClientForm } from '@/components/clients/client-form';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { Badge } from '@/components/ui/badge';

interface ClientRow {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
    phone_normalized: string | null;
    status: string;
    state: string | null;
    source_lead_id: string | null;
    assigned_agent_id: string | null;
    agent_name: string | null;
    policy_count: number | null;
    active_ap: number | null;
}

const formatPhone = (phone?: string | null) => {
    if (!phone) return '-';
    let cleaned = ('' + phone).replace(/\D/g, '');
    if (cleaned.length === 11 && cleaned.startsWith('1')) cleaned = cleaned.slice(1);
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) return `(${match[1]}) ${match[2]}-${match[3]}`;
    return phone;
};

const fmtCurrency = (v: number | null) => {
    if (v === null || v === undefined) return '-';
    return `$${Math.round(v).toLocaleString()}`;
};

export default function ClientsListPage() {
    const router = useRouter();
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [searchTerm, setSearchTerm] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);

    const queryFilters = {
        page,
        pageSize,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(searchTerm ? { search: searchTerm } : {})
    };

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.clients.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<ClientRow[]>(`/api/clients?${params.toString()}`);
        }
    });

    const columns: ColumnDef<ClientRow>[] = [
        { header: 'Name', cell: (r) => <span className="font-medium text-[14px] text-slate-200 tracking-tight">{r.first_name} {r.last_name}</span> },
        { header: 'Status', cell: (r) => (
            <Badge variant={
                r.status === 'ACTIVE' ? 'active' :
                r.status === 'DECEASED' ? 'neutral' :
                'info'
            }>
                {r.status}
            </Badge>
        )},
        { header: 'Email', cell: (r) => <span className="text-[13px] font-normal text-slate-400">{r.email || '-'}</span> },
        { header: 'Phone', cell: (r) => <span className="tracking-tight text-[13px] font-medium text-slate-400">{formatPhone(r.phone ?? r.phone_normalized)}</span> },
        { header: 'State', cell: (r) => <span className="text-[12px] font-medium text-slate-400 tracking-wide">{r.state || '-'}</span> },
        { header: 'Agent', cell: (r) => <span className="text-[13px] font-medium text-slate-400 max-w-[120px] truncate">{r.agent_name || '-'}</span> },
        { header: 'Policies', cell: (r) => <span className="text-[13px] font-medium text-slate-400 text-right">{r.policy_count ?? '-'}</span> },
        { header: 'Active AP', cell: (r) => <span className="text-[13px] font-medium tracking-tight text-emerald-700">{fmtCurrency(r.active_ap)}</span> },
        { header: 'Source', cell: (r) => r.source_lead_id ? <span className="text-[11px] font-medium bg-slate-800 text-slate-400 px-2.5 py-1 rounded-md border border-slate-800 flex items-center w-max gap-1">Converted</span> : <span className="text-[11px] font-medium text-slate-400 px-2.5 py-1 flex items-center w-max gap-1">Direct</span> }
    ];

    if (isError) return <ErrorState message={error instanceof Error ? error.message : 'An unexpected error occurred loading clients.'} />;

    const clients = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    return (
        <div className="w-full">
            <EntityHeader 
                title="Clients" 
                subtitle="Active book of business and managed relationships."
                actions={
                    <button 
                        onClick={() => setIsCreateOpen(true)}
                        className="inline-flex items-center justify-center rounded-md bg-slate-900 border border-slate-800 px-4 py-2 text-[13px] font-medium text-slate-300 shadow-xl hover:bg-slate-800/40 hover:text-slate-100 transition-colors"
                    >
                        <Plus className="mr-1.5 h-4 w-4 text-slate-500" />
                        New Client
                    </button>
                }
            />

            <FilterBar 
                searchPlaceholder="Search clients by name, email, phone..."
                searchValue={searchTerm}
                onSearchChange={(val) => { setSearchTerm(val); setPage(1); }}
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Active', value: 'ACTIVE' },
                            { label: 'Inactive', value: 'INACTIVE' },
                            { label: 'Deceased', value: 'DECEASED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={clients}
                columns={columns}
                isLoading={isLoading}
                onRowClick={(row) => router.push(`/clients/${row.id}`)}
                emptyTitle={searchTerm || statusFilter ? "No Matching Clients" : "No Clients Yet"}
                emptyDesc={searchTerm || statusFilter ? "Try adjusting your filters or search terms." : "Begin populating your active pipeline and managed relationships."}
                emptyAction={
                    <button 
                        onClick={() => setIsCreateOpen(true)} 
                        className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-300 rounded-md text-[13px] font-medium hover:bg-slate-800/40 transition-colors shadow-xl flex items-center gap-2"
                    >
                        <Plus className="w-4 h-4 text-slate-500" /> Add Direct Client
                    </button>
                }
            />

            <PaginationFooter 
                page={meta.page}
                pageSize={meta.pageSize}
                total={meta.total}
                onPageChange={setPage}
            />

            <SidePanel 
                isOpen={isCreateOpen} 
                onClose={() => setIsCreateOpen(false)} 
                title="Create Direct Client"
            >
                <div className="p-4 mb-4 text-sm text-blue-800 bg-blue-50 rounded-md border border-blue-100">
                    <strong>Note:</strong> Usually clients are converted directly from successful Leads. Use this form only for direct physical imports or manual overrides.
                </div>
                <ClientForm 
                    onSuccess={(c) => {
                        setIsCreateOpen(false);
                        router.push(`/clients/${c.id}`);
                    }} 
                    onCancel={() => setIsCreateOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
