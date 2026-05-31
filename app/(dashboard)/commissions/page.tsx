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
import { Plus, Trophy, DollarSign, Activity, Clock, Download, ArrowUpRight, AlertTriangle, CheckCircle, Wallet } from 'lucide-react';
import { ErrorState } from '@/components/ui/error-state';
import { hasCapability, useUser } from '@/hooks/use-user';
import { Badge } from '@/components/ui/badge';

export default function CommissionsListPage() {
    const { data: user } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const [page, setPage] = React.useState(1);
    const [pageSize] = React.useState(50);
    const [statusFilter, setStatusFilter] = React.useState('');
    const [periodFilter, setPeriodFilter] = React.useState('ALL_TIME');
    const [campaignFilter, setCampaignFilter] = React.useState('');
    const [previousCarrierFilter, setPreviousCarrierFilter] = React.useState('');
    const [isCreateOpen, setIsCreateOpen] = React.useState(false);
    const [activeTab, setActiveTab] = React.useState<'earnings' | 'paid'>('earnings');
    const [paidCommissions, setPaidCommissions] = React.useState<any[]>([]);
    const [paidLoading, setPaidLoading] = React.useState(false);

    const searchParams = useSearchParams();
    const agentIdParam = searchParams.get('agentId') || undefined;

    const queryFilters = {
        page,
        pageSize,
        ...(periodFilter ? { period: periodFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(campaignFilter ? { campaign: campaignFilter } : {}),
        ...(previousCarrierFilter ? { previousCarrier: previousCarrierFilter } : {}),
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

    // Fetch paid commissions when tab is active
    React.useEffect(() => {
        if (activeTab === 'paid' && user?.id) {
            setPaidLoading(true);
            fetch('/api/commissions/paid')
                .then(res => res.json())
                .then(json => {
                    setPaidCommissions(json.data || []);
                    setPaidLoading(false);
                })
                .catch(() => setPaidLoading(false));
        }
    }, [activeTab, user?.id]);

    const columns: ColumnDef<any>[] = [
        { header: 'Status', cell: (r) => isOps ? (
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
                r.commission_status === 'NEEDS_REVIEW' ? 'review' : 'neutral'
            }>
                {r.commission_status.replace('_', ' ')}
            </Badge>
        )},
        { header: 'Client', cell: (r) => <span className="font-medium text-slate-900 border-r border-slate-100 pr-4">{r.client_first_name} {r.client_last_name}</span> },
        ...(isOps ? [{ header: 'Policy Num', cell: (r: any) => <span className="font-mono text-xs text-slate-800 font-bold bg-slate-100 px-2 py-1 rounded max-w-[120px] truncate block">{r.policy_number || '—'}</span> }] : []),
        { header: 'Pol Status', cell: (r) => (
            r.policy_status ? (
                <Badge variant={r.policy_status === 'IN_FORCE' ? 'active' : r.policy_status === 'CANCELLED' || r.policy_status === 'DECLINED' ? 'issue' : 'neutral'}>
                    {r.policy_status.replace('_', ' ')}
                </Badge>
            ) : <span className="text-slate-300 font-medium">—</span>
        )},
        { header: 'Agent', cell: (r) => <Link href={`/applications?agentId=${r.agent_id}`} className="font-mono text-xs text-brand-navy font-bold hover:underline border-r border-slate-100 pr-4 block">{r.agent_first_name} {r.agent_last_name}</Link> },
        { header: 'Class', cell: (r) => <Badge variant="neutral">{r.agent_payout_class === 'UNKNOWN' && r.commission_source === 'SOLD_SHEET_IMPORTED' ? 'Imported' : r.agent_payout_class || 'N/A'}</Badge> },
        { header: 'AP', cell: (r) => <span className="font-mono text-slate-600 font-medium">${Number(r.estimated_annual_premium || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Agent Comm.', cell: (r) => <span className="font-mono text-slate-600 font-medium">${Number(r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Paid', cell: (r) => <span className={`font-mono font-bold ${r.commission_status === 'PAID' ? 'text-emerald-700' : 'text-slate-400'}`}>${Number(r.commission_status === 'PAID' ? (r.paid_commission || 0) : 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Post-Dated', cell: (r) => r.commission_status === 'POST_DATED' ? <span className="font-mono font-bold text-amber-600">${Number(r.paid_commission || r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> : <span className="text-slate-300">—</span> },
        { header: 'Chargeback', cell: (r) => (r.commission_status === 'CHARGEBACK' || r.commission_status === 'REJECTED') ? <span className="font-mono font-bold text-red-600">-${Number(r.paid_commission || r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> : <span className="text-slate-300">—</span> },
        { header: 'Notes', cell: (r) => r.review_reason ? <span className="text-amber-700 text-xs font-medium max-w-[160px] truncate block" title={r.review_reason}>{r.review_reason}</span> : <span className="text-slate-300">—</span> },
        ...(isOps ? [{ header: 'Prior Carrier', cell: (r: any) => <span className="text-slate-600 text-xs font-semibold whitespace-nowrap">{r.previous_carrier || '—'}</span> }] : []),
        ...(isOps ? [{ header: 'Campaign', cell: (r: any) => <span className="text-brand-navy text-xs font-mono bg-brand-slate/10 px-2 py-0.5 rounded max-w-[150px] truncate block">{r.utm_campaign || '—'}</span> }] : []),
        ...(isOps ? [{ header: 'Source', cell: (r: any) => {
            const src = r.commission_source || 'UNKNOWN';
            const label = src === 'SOLD_SHEET_IMPORTED' ? 'Import' : src === 'COMP_ENGINE_CALCULATED' ? 'Engine' : src === 'MANUAL_FINANCE_OVERRIDE' ? 'Manual' : src === 'CARRIER_STATEMENT_IMPORTED' ? 'Statement' : src;
            const color = src === 'COMP_ENGINE_CALCULATED' ? 'bg-emerald-50 text-emerald-600' : src === 'SOLD_SHEET_IMPORTED' ? 'bg-blue-50 text-blue-600' : src === 'CARRIER_STATEMENT_IMPORTED' ? 'bg-purple-50 text-purple-600' : 'bg-slate-50 text-slate-600';
            return <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${color}`}>{label}</span>;
        }}] : []),
        { header: 'Statement', cell: (r) => <span className="text-slate-500 text-xs font-mono whitespace-nowrap">{r.carrier_statement_date ? new Date(r.carrier_statement_date).toLocaleDateString() : '—'}</span> },
        { header: 'Logged', cell: (r) => <span className="text-slate-400 text-xs font-mono whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</span> }
    ];

    if (isError) return <ErrorState message={error.message} />;

    const commissions = response?.data || [];
    const meta = response?.meta || { page: 1, pageSize: 50, total: 0, summary: {} };
    const summary = meta.summary || {};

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
                        <div className="flex items-center gap-2">
                            <Link
                                href="/admin/comp-review"
                                className="inline-flex items-center justify-center rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                            >
                                <AlertTriangle className="mr-1.5 h-4 w-4" />
                                Review Queue
                                {summary.needs_review_count > 0 && (
                                    <span className="ml-1.5 inline-flex items-center justify-center h-5 min-w-[20px] rounded-full bg-amber-200 text-[11px] font-bold text-amber-800 px-1">
                                        {summary.needs_review_count}
                                    </span>
                                )}
                            </Link>
                            <a
                                href={`/api/commissions/export?status=${statusFilter || ''}&compStatus=`}
                                className="inline-flex items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 transition-colors"
                                download
                            >
                                <Download className="mr-1.5 h-4 w-4" />
                                Export CSV
                            </a>
                            <button 
                                onClick={() => setIsCreateOpen(true)}
                                className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                            >
                                <Plus className="mr-1.5 h-4 w-4" />
                                Log Manual Statement
                            </button>
                        </div>
                    )
                }
            />

            {/* Tab Bar */}
            <div className="flex items-center gap-1 border-b border-slate-200 mt-4 mb-0">
                <button
                    onClick={() => setActiveTab('earnings')}
                    className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
                        activeTab === 'earnings'
                            ? 'text-brand-accent'
                            : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    <span className="flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5" />
                        Commission Tracking
                    </span>
                    {activeTab === 'earnings' && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-accent rounded-t" />
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('paid')}
                    className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
                        activeTab === 'paid'
                            ? 'text-brand-accent'
                            : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    <span className="flex items-center gap-1.5">
                        <Wallet className="h-3.5 w-3.5" />
                        Paid Commissions
                    </span>
                    {activeTab === 'paid' && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-accent rounded-t" />
                    )}
                </button>
            </div>

            {/* Accounting / Dashboard Cards */}
            {isOps ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-8 mt-6">
                    <div className="bg-slate-50/50 rounded flex flex-col justify-center px-5 py-6 border border-slate-200 shadow-sm relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-slate-500 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Submitted Premium</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-slate-800 z-10">${Number(summary.total_ap || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                    </div>
                    
                    <div className="bg-emerald-50/50 rounded flex flex-col justify-center px-5 py-6 border border-emerald-100 shadow-sm relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-emerald-700 tracking-wide mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Commissions Pending</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-emerald-700 z-10">${Number(summary.total_pending_commission || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                        <div className="mt-3 text-xs text-emerald-700/70 font-semibold flex gap-4 border-t border-emerald-100 pt-3">
                             <span>Paid: ${Number(summary.total_paid || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                             <span>Post-Dated: ${Number(summary.total_post_dated || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                        </div>
                    </div>

                    <div className="bg-red-50/50 rounded flex flex-col justify-center px-5 py-6 border border-red-100 shadow-sm relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-red-600 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Chargebacks</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-red-600 z-10">-${Number(summary.total_chargebacks || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                    </div>

                    <div className="bg-amber-50/50 rounded flex flex-col justify-center px-5 py-6 border border-amber-100 shadow-sm relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-amber-700 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> Needs Review</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-amber-700 z-10">{summary.needs_review_count || 0}</p>
                        {summary.missing_amount_count > 0 && (
                            <div className="mt-2 text-xs text-amber-600/80 font-semibold flex items-center gap-1 border-t border-amber-100 pt-2">
                                <AlertTriangle className="w-3 h-3" />
                                {summary.missing_amount_count} missing commission amount
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 mt-6">
                    <div className="bg-emerald-50/30 rounded flex flex-col justify-center px-6 py-8 border border-emerald-100 shadow-md relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-emerald-700 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Expected Pipeline</p>
                        <p className="text-5xl font-extrabold tracking-tighter text-emerald-600 z-10">${(dashboardResp?.data?.kpi_summary?.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="bg-slate-50/50 rounded flex flex-col justify-center px-6 py-8 border-none shadow-sm relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-slate-500 tracking-wide mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Settled YTD</p>
                        <p className="text-4xl font-extrabold tracking-tighter text-slate-800 z-10">${Number(summary.total_paid || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="bg-slate-50/50 rounded flex flex-col justify-center px-6 py-8 border-none shadow-sm relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-slate-500 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> Post-Dated</p>
                        <p className="text-4xl font-extrabold tracking-tighter text-amber-500 z-10">${Number(summary.total_post_dated || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                </div>
            )}

            {activeTab === 'earnings' ? (
            <>

            <FilterBar 
                searchPlaceholder="Search entries..."
                searchValue=""
                onSearchChange={() => {}}
                filters={[
                    {
                        label: 'Period',
                        value: periodFilter,
                        onChange: (val) => { setPeriodFilter(val); setPage(1); },
                        options: [
                            { label: 'Today', value: 'DAY' },
                            { label: 'This Week', value: 'WEEK' },
                            { label: 'This Month', value: 'MONTH' },
                            { label: 'This Year', value: 'YEAR' },
                            { label: 'All Time', value: 'ALL_TIME' }
                        ]
                    },
                    {
                        label: 'Status',
                        value: statusFilter,
                        onChange: (val) => { setStatusFilter(val); setPage(1); },
                        options: [
                            { label: 'Pending', value: 'PENDING' },
                            { label: 'Paid', value: 'PAID' },
                            { label: 'Post-Dated', value: 'POST_DATED' },
                            { label: 'Chargeback', value: 'CHARGEBACK' },
                            { label: 'Partial', value: 'PARTIAL' },
                            { label: 'Needs Review', value: 'NEEDS_REVIEW' }
                        ]
                    }
                ]}
                actions={
                    isOps ? (
                        <div className="flex items-center gap-3">
                            <input
                                type="text"
                                value={previousCarrierFilter}
                                onChange={(e) => { setPreviousCarrierFilter(e.target.value); setPage(1); }}
                                placeholder="Prior Carrier..."
                                className="w-32 lg:w-40 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-md text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors"
                            />
                            <input
                                type="text"
                                value={campaignFilter}
                                onChange={(e) => { setCampaignFilter(e.target.value); setPage(1); }}
                                placeholder="Campaign..."
                                className="w-32 lg:w-40 px-3 py-1.5 bg-white border border-slate-200 hover:border-slate-300 rounded-md text-sm text-brand-navy placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors"
                            />
                        </div>
                    ) : undefined
                }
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
            </>
            ) : (
            /* Paid Commissions Tab */
            <div className="mt-6">
                {paidLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-accent"></div>
                    </div>
                ) : paidCommissions.length === 0 ? (
                    <div className="text-center py-16 bg-white border border-slate-200 rounded-xl">
                        <Wallet className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                        <h3 className="text-lg font-semibold text-slate-700">No Paid Commissions Yet</h3>
                        <p className="text-sm text-slate-500 mt-1">Commissions will appear here after finance processes your payroll.</p>
                    </div>
                ) : (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
                            <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-emerald-600" />
                                Paid to You ({paidCommissions.length})
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Client</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Carrier</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Policy</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase">Amount Paid</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Payment Date</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Method</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Bank Ref</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {paidCommissions.map((pc: any) => (
                                        <tr key={pc.commission_id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-3 text-sm font-medium text-slate-800">{pc.client_name || '—'}</td>
                                            <td className="px-4 py-3 text-sm text-slate-600">{pc.carrier_name || '—'}</td>
                                            <td className="px-4 py-3 text-sm font-mono text-slate-600">{pc.policy_number || '—'}</td>
                                            <td className="px-4 py-3 text-right text-sm font-bold text-emerald-700">
                                                ${Number(pc.amount_paid || pc.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-4 py-3 text-sm text-slate-600">
                                                {pc.payment_date ? new Date(pc.payment_date).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-sm">
                                                {pc.payment_method ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                                        {pc.payment_method}
                                                    </span>
                                                ) : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-sm font-mono text-xs text-slate-500">{pc.bank_reference || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
            )}
        </div>
    );
}
