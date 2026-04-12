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
import { AdminPayoutStatusControl } from '@/components/commissions/admin-payout-status-control';
import { Plus, Trophy, DollarSign, Activity, Clock } from 'lucide-react';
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

    // Parallel fetch for Earnings Table
    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.commissions.list(queryFilters),
        queryFn: () => {
            const params = new URLSearchParams(queryFilters as any);
            return apiClient<any>(`/api/commissions?${params.toString()}`);
        }
    });

    // Parallel fetch for Dashboard KPIs (Rank & Total AP Written)
    const { data: dashboardResp } = useQuery({
        queryKey: queryKeys.dashboards.summary({ userId: user?.id, role: user?.role }),
        queryFn: () => apiClient<any>(`/api/dashboards?dateRange=mtd`),
        enabled: !!user
    });

    const columns: ColumnDef<any>[] = [
        { header: 'Status', cell: (r) => user?.role === 'ADMIN' ? (
            <AdminPayoutStatusControl 
                commissionId={r.id} 
                currentStatus={r.commission_status} 
                currentPaid={r.paid_commission} 
                currentDate={r.carrier_statement_date} 
            />
        ) : (
            <Badge variant={
                r.commission_status === 'PAID' ? 'active' :
                r.commission_status === 'POST_DATED' || r.commission_status === 'PENDING' ? 'pending' :
                r.commission_status === 'CHARGEBACK' || r.commission_status === 'REJECTED' ? 'issue' :
                r.commission_status === 'NEEDS_REVIEW' ? 'review' :
                'neutral'
            }>
                {r.commission_status.replace('_', ' ')}
            </Badge>
        )},
        { header: 'Policy Ref', cell: (r) => <span className="font-mono text-xs uppercase text-slate-600 tracking-wider font-semibold">{r.policy_id.split('-')[0]}</span> },
        { header: 'Policy Status', cell: (r) => (
            r.policy_status ? (
                <Badge variant={
                    r.policy_status === 'IN_FORCE' ? 'active' : 
                    r.policy_status === 'CANCELLED' || r.policy_status === 'DECLINED' ? 'issue' : 
                    'neutral'
                }>
                    {r.policy_status.replace('_', ' ')}
                </Badge>
            ) : <span className="text-slate-300 font-medium">—</span>
        )},
        { header: 'Agent', cell: (r) => <Link href={`/applications?agentId=${r.agent_id}`} className="font-mono text-xs text-brand-navy font-bold hover:underline">{r.agent_id.split('-')[0]}</Link> },
        { header: 'Payout Class', cell: (r) => (
            <Badge variant="neutral">{r.agent_payout_class || 'UNKNOWN'}</Badge>
        )},
        { header: 'Estimated Agent Commission', cell: (r) => <span className="font-mono text-slate-500 font-medium">${Number(r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Paid Commission', cell: (r) => <span className={`font-mono font-bold ${r.commission_status === 'PAID' ? 'text-emerald-700' : 'text-slate-400'}`}>${Number(r.commission_status === 'PAID' ? (r.paid_commission || 0) : 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Post-Dated', cell: (r) => r.commission_status === 'POST_DATED' ? <span className="font-mono font-bold text-amber-600">${Number(r.paid_commission || r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> : <span className="text-slate-300">—</span> },
        { header: 'Chargeback', cell: (r) => (r.commission_status === 'CHARGEBACK' || r.commission_status === 'REJECTED') ? <span className="font-mono font-bold text-red-600">-${Number(r.paid_commission || r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> : <span className="text-slate-300">—</span> },
        { header: 'Statement Date', cell: (r) => <span className="text-slate-500 text-sm font-mono">{r.carrier_statement_date ? new Date(r.carrier_statement_date).toLocaleDateString() : '—'}</span> },
        { header: 'Logged', cell: (r) => <span className="text-slate-400 text-xs font-mono whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const commissions = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0 };

    // DB Driven Verified Earnings (Paid Only)
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const paidMTD = commissions
        .filter((c: any) => c.commission_status === 'PAID' && new Date(c.carrier_statement_date || c.created_at) >= monthStart)
        .reduce((sum: number, c: any) => sum + Number(c.paid_commission || 0), 0);
        
    const postDatedMTD = commissions
        .filter((c: any) => c.commission_status === 'POST_DATED' && new Date(c.carrier_statement_date || c.created_at) >= monthStart)
        .reduce((sum: number, c: any) => sum + Number(c.paid_commission || c.agent_commission_amount || 0), 0);

    // Dynamic Dashboard Injection
    let apWritten = 0;
    let rankDisplay = 'No Rank Yet';
    let gapToNext = 'Close your first deal to enter rankings';

    if (dashboardResp?.data) {
        const kpis = dashboardResp.data.kpi_summary;
        apWritten = kpis.written_premium || 0;

        const rankings = dashboardResp.data.premium_by_agent || [];
        const myRankIdx = rankings.findIndex((r: any) => r.agent_id === user?.id);
        
        if (myRankIdx !== -1 && (kpis.written_deal_count > 0 || kpis.placed_deal_count > 0)) {
            rankDisplay = `#${myRankIdx + 1}`;
            if (myRankIdx > 0 && rankings[0]) {
                const diff = rankings[0].total - rankings[myRankIdx].total;
                gapToNext = `$${diff.toLocaleString(undefined, { maximumFractionDigits: 0 })} behind #${1} (${rankings[0].agent_name})`;
            } else if (myRankIdx === 0) {
                gapToNext = 'System Leader';
            }
        }
    }

    return (
        <div className="w-full">
            <EntityHeader 
                title={user?.role === 'AGENT' ? 'My Commissions' : 'Commission Tracking'} 
                subtitle={user?.role === 'AGENT' ? 'Track your estimated and paid performance.' : 'Organization commission tracking.'}
                actions={
                    isOps && (
                        <button 
                            onClick={() => setIsCreateOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Log Manual Statement
                        </button>
                    )
                }
            />

            {/* Top Row Restructuring: Pipeline Earned, Carrier Settled, Post-Dated */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 mt-6">
                <div className="bg-emerald-50/30 rounded flex flex-col justify-center px-6 py-8 border border-emerald-100 shadow-md relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-10 transition-opacity">
                        <Activity className="w-24 h-24 text-emerald-600" />
                    </div>
                    <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Expected Pipeline (MTD)</p>
                    <p className="text-5xl font-extrabold tracking-tighter text-emerald-600 z-10">${(dashboardResp?.data?.kpi_summary?.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                </div>
                
                <div className="bg-slate-50/50 rounded flex flex-col justify-center px-6 py-8 border-none shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                        <DollarSign className="w-24 h-24" />
                    </div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Carrier Settled</p>
                    <p className="text-4xl font-extrabold tracking-tighter text-slate-800 z-10">${paidMTD.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                </div>

                <div className="bg-slate-50/50 rounded flex flex-col justify-center px-6 py-8 border-none shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                        <Clock className="w-24 h-24" />
                    </div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 z-10 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> Post-Dated</p>
                    <p className="text-4xl font-extrabold tracking-tighter text-amber-500 z-10">${postDatedMTD.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                </div>
            </div>

            <FilterBar 
                searchPlaceholder="Search entries..."
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'All Statuses', value: '' },
                            { label: 'Pending Processing', value: 'CALCULATED' },
                            { label: 'Under Review', value: 'NEEDS_REVIEW' },
                            { label: 'Carrier Settled', value: 'PAID' },
                            { label: 'Chargeback', value: 'REJECTED' }
                        ]
                    }
                ]}
            />

            <DataTable 
                data={commissions}
                columns={columns}
                isLoading={isLoading}
                emptyTitle={statusFilter === 'PAID' ? 'No Paid Commissions Yet' : statusFilter === 'CALCULATED' ? 'No Estimated Commissions Yet' : 'No Commissions Found'}
                emptyDesc="Adjust filters or close deals to populate."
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
                        <strong>Notice:</strong> Carrier reconciliations automatically sync this ledger. Manual inputs are for edge-case exceptions only.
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
