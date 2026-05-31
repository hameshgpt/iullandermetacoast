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
import { Plus, Trophy, DollarSign, Activity, Clock, Download, ArrowUpRight, AlertTriangle, CheckCircle, Wallet, BarChart3, XCircle, CalendarOff } from 'lucide-react';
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
    const [activeTab, setActiveTab] = React.useState<'earnings' | 'paid' | 'chargebacks'>('earnings');
    const [cbData, setCbData] = React.useState<any>(null);
    const [cbLoading, setCbLoading] = React.useState(false);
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

    // Fetch chargeback analytics when tab is active
    React.useEffect(() => {
        if (activeTab === 'chargebacks' && isOps && !cbData) {
            setCbLoading(true);
            fetch('/api/commissions/chargebacks')
                .then(res => res.json())
                .then(json => {
                    setCbData(json.data || null);
                    setCbLoading(false);
                })
                .catch(() => setCbLoading(false));
        }
    }, [activeTab, isOps, cbData]);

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
        { header: 'Client', cell: (r) => <span className="font-medium text-slate-100 border-r border-slate-700 pr-4">{r.client_first_name} {r.client_last_name}</span> },
        ...(isOps ? [{ header: 'Policy Num', cell: (r: any) => <span className="font-mono text-xs text-slate-200 font-bold bg-slate-800 px-2 py-1 rounded max-w-[120px] truncate block">{r.policy_number || '—'}</span> }] : []),
        { header: 'Pol Status', cell: (r) => (
            r.policy_status ? (
                <Badge variant={r.policy_status === 'IN_FORCE' ? 'active' : r.policy_status === 'CANCELLED' || r.policy_status === 'DECLINED' ? 'issue' : 'neutral'}>
                    {r.policy_status.replace('_', ' ')}
                </Badge>
            ) : <span className="text-slate-500 font-medium">—</span>
        )},
        { header: 'Agent', cell: (r) => <Link href={`/applications?agentId=${r.agent_id}`} className="font-mono text-xs text-brand-accent font-bold hover:underline border-r border-slate-700 pr-4 block">{r.agent_first_name} {r.agent_last_name}</Link> },
        { header: 'Class', cell: (r) => <Badge variant="neutral">{r.agent_payout_class === 'UNKNOWN' && r.commission_source === 'SOLD_SHEET_IMPORTED' ? 'Imported' : r.agent_payout_class || 'N/A'}</Badge> },
        { header: 'AP', cell: (r) => {
            const isChargeback = r.commission_status === 'CHARGEBACK' || r.commission_status === 'REJECTED';
            return <span className={`font-mono font-medium ${isChargeback ? 'text-slate-500 line-through' : 'text-slate-300'}`}>${Number(r.estimated_annual_premium || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>;
        }},
        { header: 'Payable Comm.', cell: (r) => {
            const isChargeback = r.commission_status === 'CHARGEBACK' || r.commission_status === 'REJECTED';
            if (isChargeback) {
                const wasPaid = Number(r.paid_commission || 0) > 0;
                return wasPaid
                    ? <span className="font-mono text-rose-400 font-medium">${Number(r.paid_commission).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    : <span className="text-slate-500 text-xs">$0 — cancelled</span>;
            }
            return <span className="font-mono text-slate-300 font-medium">${Number(r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>;
        }},
        { header: 'Paid to Agent', cell: (r) => <span className={`font-mono font-bold ${r.commission_status === 'PAID' ? 'text-emerald-400' : 'text-slate-500'}`}>${Number(r.commission_status === 'PAID' ? (r.paid_commission || 0) : 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> },
        { header: 'Post-Dated', cell: (r) => r.commission_status === 'POST_DATED' ? <span className="font-mono font-bold text-amber-300">${Number(r.paid_commission || r.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> : <span className="text-slate-500">—</span> },
        { header: 'Clawback', cell: (r) => {
            const isChargeback = r.commission_status === 'CHARGEBACK' || r.commission_status === 'REJECTED';
            if (!isChargeback) return <span className="text-slate-500">—</span>;
            const wasPaid = Number(r.paid_commission || 0) > 0;
            return wasPaid
                ? <span className="font-mono font-bold text-rose-400">-${Number(r.paid_commission).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                : <span className="text-slate-500 text-xs">$0 — not paid</span>;
        }},
        { header: 'Notes', cell: (r) => r.review_reason ? <span className="text-amber-300 text-xs font-medium max-w-[160px] truncate block" title={r.review_reason}>{r.review_reason}</span> : <span className="text-slate-500">—</span> },
        ...(isOps ? [{ header: 'Prior Carrier', cell: (r: any) => <span className="text-slate-300 text-xs font-semibold whitespace-nowrap">{r.previous_carrier || '—'}</span> }] : []),
        ...(isOps ? [{ header: 'Campaign', cell: (r: any) => <span className="text-brand-accent text-xs font-mono bg-slate-800 px-2 py-0.5 rounded max-w-[150px] truncate block">{r.utm_campaign || '—'}</span> }] : []),
        ...(isOps ? [{ header: 'Source', cell: (r: any) => {
            const src = r.commission_source || 'UNKNOWN';
            const label = src === 'SOLD_SHEET_IMPORTED' ? 'Import' : src === 'COMP_ENGINE_CALCULATED' ? 'Engine' : src === 'MANUAL_FINANCE_OVERRIDE' ? 'Manual' : src === 'CARRIER_STATEMENT_IMPORTED' ? 'Statement' : src;
            const color = src === 'COMP_ENGINE_CALCULATED' ? 'bg-emerald-900/50 text-emerald-400' : src === 'SOLD_SHEET_IMPORTED' ? 'bg-blue-900/50 text-blue-400' : src === 'CARRIER_STATEMENT_IMPORTED' ? 'bg-purple-900/50 text-purple-400' : 'bg-slate-800 text-slate-400';
            return <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${color}`}>{label}</span>;
        }}] : []),
        { header: 'Statement', cell: (r) => <span className="text-slate-400 text-xs font-mono whitespace-nowrap">{r.carrier_statement_date ? new Date(r.carrier_statement_date).toLocaleDateString() : '—'}</span> },
        { header: 'Logged', cell: (r) => <span className="text-slate-500 text-xs font-mono whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</span> }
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
                                className="inline-flex items-center justify-center rounded-md bg-amber-900/40 px-3 py-2 text-sm font-semibold text-amber-300 border border-amber-700/50 hover:bg-amber-900/60 transition-colors"
                            >
                                <AlertTriangle className="mr-1.5 h-4 w-4" />
                                Review Queue
                                {summary.needs_review_count > 0 && (
                                    <span className="ml-1.5 inline-flex items-center justify-center h-5 min-w-[20px] rounded-full bg-amber-800 text-[11px] font-bold text-amber-200 px-1">
                                        {summary.needs_review_count}
                                    </span>
                                )}
                            </Link>
                            <a
                                href={`/api/commissions/export?status=${statusFilter || ''}&compStatus=`}
                                className="inline-flex items-center justify-center rounded-md bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-300 border border-slate-700 hover:bg-slate-700 hover:border-slate-600 transition-colors"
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
            <div className="flex items-center gap-1 border-b border-slate-800 mt-4 mb-0">
                <button
                    onClick={() => setActiveTab('earnings')}
                    className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
                        activeTab === 'earnings'
                            ? 'text-brand-accent'
                            : 'text-slate-400 hover:text-slate-200'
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
                            : 'text-slate-400 hover:text-slate-200'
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
                {isOps && (
                    <button
                        onClick={() => setActiveTab('chargebacks')}
                        className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
                            activeTab === 'chargebacks'
                                ? 'text-brand-accent'
                                : 'text-slate-400 hover:text-slate-200'
                        }`}
                    >
                        <span className="flex items-center gap-1.5">
                            <BarChart3 className="h-3.5 w-3.5" />
                            Chargebacks
                        </span>
                        {activeTab === 'chargebacks' && (
                            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-accent rounded-t" />
                        )}
                    </button>
                )}
            </div>

            {/* Accounting / Dashboard Cards */}
            {isOps ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-8 mt-6">
                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-5 py-6 border border-slate-800 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-slate-400 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Submitted Premium</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-slate-100 z-10">${Number(summary.total_ap || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                    </div>
                    
                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-5 py-6 border border-emerald-800/50 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-emerald-400 tracking-wide mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Commissions Pending</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-emerald-400 z-10">${Number(summary.total_pending_commission || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                        <div className="mt-3 text-xs text-emerald-400/70 font-semibold flex gap-4 border-t border-emerald-800/40 pt-3">
                             <span>Paid: ${Number(summary.total_paid || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                             <span>Post-Dated: ${Number(summary.total_post_dated || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                        </div>
                    </div>

                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-5 py-6 border border-rose-800/50 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-rose-400 tracking-wide mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Agent Clawbacks</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-rose-400 z-10">{Number(summary.agent_clawbacks || 0) > 0 ? `-$${Number(summary.agent_clawbacks).toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '$0'}</p>
                        <div className="mt-3 text-xs text-rose-400/70 font-semibold flex flex-wrap gap-x-4 gap-y-1 border-t border-rose-800/40 pt-3">
                             <span>Cancelled AP: ${Number(summary.cancelled_ap || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                             <span>Rows: {summary.chargeback_count || 0}</span>
                             <span>Needs Review: {summary.chargeback_needs_review_count || 0}</span>
                        </div>
                    </div>

                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-5 py-6 border border-amber-800/50 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-amber-300 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> Needs Review</p>
                        <p className="text-3xl font-extrabold tracking-tighter text-amber-300 z-10">{summary.needs_review_count || 0}</p>
                        {summary.missing_amount_count > 0 && (
                            <div className="mt-2 text-xs text-amber-400/80 font-semibold flex items-center gap-1 border-t border-amber-800/40 pt-2">
                                <AlertTriangle className="w-3 h-3" />
                                {summary.missing_amount_count} missing commission amount
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 mt-6">
                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-6 py-8 border border-emerald-800/50 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-emerald-400 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> Expected Pipeline</p>
                        <p className="text-5xl font-extrabold tracking-tighter text-emerald-400 z-10">${(dashboardResp?.data?.kpi_summary?.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-6 py-8 border border-slate-800 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-slate-400 tracking-wide mb-2 z-10 flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5"/> Settled YTD</p>
                        <p className="text-4xl font-extrabold tracking-tighter text-slate-100 z-10">${Number(summary.total_paid || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="bg-slate-900 rounded-2xl flex flex-col justify-center px-6 py-8 border border-slate-800 shadow-xl relative overflow-hidden group">
                        <p className="text-[13px] font-medium text-slate-400 tracking-wide mb-2 z-10 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> Post-Dated</p>
                        <p className="text-4xl font-extrabold tracking-tighter text-amber-300 z-10">${Number(summary.total_post_dated || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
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
                                className="w-32 lg:w-40 px-3 py-1.5 bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-md text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors"
                            />
                            <input
                                type="text"
                                value={campaignFilter}
                                onChange={(e) => { setCampaignFilter(e.target.value); setPage(1); }}
                                placeholder="Campaign..."
                                className="w-32 lg:w-40 px-3 py-1.5 bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-md text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors"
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
                    <div className="p-4 mb-4 text-sm text-blue-300 bg-blue-900/30 rounded-md border border-blue-800/50">
                        <strong>Notice:</strong> Carrier reconciliations automatically sync this ledger. Manual inputs are for edge-case exceptions only.
                    </div>
                    <CommissionForm 
                        onSuccess={() => setIsCreateOpen(false)} 
                        onCancel={() => setIsCreateOpen(false)} 
                    />
                </SidePanel>
            )}
            </>
            ) : activeTab === 'paid' ? (
            /* Paid Commissions Tab */
            <div className="mt-6">
                {paidLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-accent"></div>
                    </div>
                ) : paidCommissions.length === 0 ? (
                    <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl">
                        <Wallet className="h-12 w-12 text-slate-500 mx-auto mb-3" />
                        <h3 className="text-lg font-semibold text-slate-200">No Paid Commissions Yet</h3>
                        <p className="text-sm text-slate-400 mt-1">Commissions will appear here after finance processes your payroll.</p>
                    </div>
                ) : (
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                        <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                            <h2 className="font-semibold text-slate-100 flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-emerald-400" />
                                Paid to You ({paidCommissions.length})
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-800">
                                <thead className="bg-slate-950/60">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Client</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Carrier</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Policy</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Amount Paid</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Payment Date</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Method</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Bank Ref</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {paidCommissions.map((pc: any) => (
                                        <tr key={pc.commission_id} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-4 py-3 text-sm font-medium text-slate-200">{pc.client_name || '—'}</td>
                                            <td className="px-4 py-3 text-sm text-slate-300">{pc.carrier_name || '—'}</td>
                                            <td className="px-4 py-3 text-sm font-mono text-slate-300">{pc.policy_number || '—'}</td>
                                            <td className="px-4 py-3 text-right text-sm font-bold text-emerald-400 font-mono">
                                                ${Number(pc.amount_paid || pc.agent_commission_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-4 py-3 text-sm text-slate-300">
                                                {pc.payment_date ? new Date(pc.payment_date).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-sm">
                                                {pc.payment_method ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-900/50 text-blue-400 border border-blue-800/50">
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
            ) : activeTab === 'chargebacks' && isOps ? (
            /* Chargebacks Analytics Tab */
            <div className="mt-6">
                {cbLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-accent"></div>
                    </div>
                ) : !cbData ? (
                    <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl">
                        <XCircle className="h-12 w-12 text-slate-500 mx-auto mb-3" />
                        <h3 className="text-lg font-semibold text-slate-200">Unable to Load Chargeback Data</h3>
                        <p className="text-sm text-slate-400 mt-1">Try refreshing the page.</p>
                    </div>
                ) : (
                <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
                        <div className="bg-slate-900 rounded-2xl px-5 py-5 border border-slate-800 shadow-xl">
                            <p className="text-[12px] font-medium text-slate-400 tracking-wide mb-1.5 flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> Chargeback Rows</p>
                            <p className="text-2xl font-extrabold tracking-tight text-slate-100">{cbData.summary.chargeback_count}</p>
                            <p className="text-[11px] text-slate-500 mt-1 font-medium">{cbData.summary.needs_review_count} needs review</p>
                        </div>
                        <div className="bg-slate-900 rounded-2xl px-5 py-5 border border-slate-800 shadow-xl">
                            <p className="text-[12px] font-medium text-slate-400 tracking-wide mb-1.5 flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" /> Chargeback AP</p>
                            <p className="text-2xl font-extrabold tracking-tight text-slate-100">${Number(cbData.summary.chargeback_ap || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                        </div>
                        <div className="bg-slate-900 rounded-2xl px-5 py-5 border border-rose-800/50 shadow-xl">
                            <p className="text-[12px] font-medium text-rose-400 tracking-wide mb-1.5 flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" /> Agent Clawbacks</p>
                            <p className="text-2xl font-extrabold tracking-tight text-rose-400">{Number(cbData.summary.agent_clawbacks || 0) > 0 ? `-$${Number(cbData.summary.agent_clawbacks).toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '$0'}</p>
                            <p className="text-[11px] text-rose-400/60 mt-1 font-medium">{Number(cbData.summary.agent_clawbacks || 0) > 0 ? 'Paid commissions to recover' : 'No paid agent commissions to recover'}</p>
                        </div>
                        <div className="bg-slate-900 rounded-2xl px-5 py-5 border border-amber-800/50 shadow-xl">
                            <p className="text-[12px] font-medium text-amber-300 tracking-wide mb-1.5 flex items-center gap-1"><BarChart3 className="w-3.5 h-3.5" /> Chargeback Rate</p>
                            <p className="text-2xl font-extrabold tracking-tight text-amber-300">{cbData.summary.chargeback_rate}%</p>
                            <p className="text-[11px] text-amber-300/60 mt-1 font-medium">{cbData.summary.chargeback_count} of {cbData.summary.total_commission_rows} commission-stage policies</p>
                        </div>
                        <div className="bg-slate-900 rounded-2xl px-5 py-5 border border-amber-800/50 shadow-xl">
                            <p className="text-[12px] font-medium text-amber-300 tracking-wide mb-1.5 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Needs Review</p>
                            <p className="text-2xl font-extrabold tracking-tight text-amber-300">{cbData.summary.needs_review_count}</p>
                        </div>
                        <div className="bg-slate-900 rounded-2xl px-5 py-5 border border-slate-800 shadow-xl">
                            <p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1.5 flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" /> Agency Lost Gross</p>
                            <p className="text-2xl font-extrabold tracking-tight text-slate-400">${Number(cbData.summary.known_agency_lost_gross || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                            <p className="text-[11px] text-slate-600 mt-1 font-medium">Partial — {cbData.summary.agency_gross_populated_count} of {cbData.summary.chargeback_count} rows calculated</p>
                        </div>
                    </div>

                    {/* By Agent Table */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden mb-6">
                        <div className="p-4 border-b border-slate-800 bg-slate-950/60">
                            <h2 className="font-semibold text-slate-100 flex items-center gap-2">
                                <Activity className="h-4 w-4 text-brand-accent" />
                                Chargeback Rate by Agent
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-800">
                                <thead className="bg-slate-950/60">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Agent</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Total Policies</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Chargebacks</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">CB Rate</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">CB AP</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Agent Clawback</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {cbData.by_agent.map((a: any) => (
                                        <tr key={a.agent_name} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-4 py-3 text-sm font-medium text-slate-200">{a.agent_name}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono text-slate-300">{a.total_policies}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono font-bold text-rose-400">{a.chargebacks}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono font-bold">
                                                <span className={a.cb_rate > 15 ? 'text-rose-400' : a.cb_rate > 10 ? 'text-amber-300' : 'text-slate-300'}>{a.cb_rate}%</span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono text-slate-300">${Number(a.cb_ap).toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono">
                                                {a.agent_clawback > 0 ? <span className="text-rose-400 font-bold">-${Number(a.agent_clawback).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> : <span className="text-slate-500">$0</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* By Carrier Table */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden mb-6">
                        <div className="p-4 border-b border-slate-800 bg-slate-950/60">
                            <h2 className="font-semibold text-slate-100 flex items-center gap-2">
                                <Activity className="h-4 w-4 text-brand-accent" />
                                Chargeback Rate by Carrier
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-800">
                                <thead className="bg-slate-950/60">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Carrier</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Total Policies</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Chargebacks</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">CB Rate</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">CB AP</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {cbData.by_carrier.map((c: any) => (
                                        <tr key={c.carrier_name} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-4 py-3 text-sm font-medium text-slate-200">{c.carrier_name}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono text-slate-300">{c.total_policies}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono font-bold text-rose-400">{c.chargebacks}</td>
                                            <td className="px-4 py-3 text-sm text-right font-mono font-bold">
                                                <span className={c.cb_rate > 15 ? 'text-rose-400' : c.cb_rate > 10 ? 'text-amber-300' : 'text-slate-300'}>{c.cb_rate}%</span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-right font-mono text-slate-300">${Number(c.cb_ap).toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Aging Unavailable Panel */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6 mb-6">
                        <div className="flex items-start gap-3">
                            <CalendarOff className="h-5 w-5 text-slate-500 mt-0.5 flex-shrink-0" />
                            <div>
                                <h3 className="text-sm font-semibold text-slate-300">Chargeback aging unavailable</h3>
                                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                    Chargeback/cancel dates are not currently captured. Aging buckets will become available once <code className="text-slate-400 bg-slate-800 px-1 py-0.5 rounded text-[10px]">chargeback_detected_at</code> or <code className="text-slate-400 bg-slate-800 px-1 py-0.5 rounded text-[10px]">cancel_date</code> is populated on policy records.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* All Chargebacks Detail Table */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                        <div className="p-4 border-b border-slate-800 bg-slate-950/60">
                            <h2 className="font-semibold text-slate-100 flex items-center gap-2">
                                <XCircle className="h-4 w-4 text-rose-400" />
                                All Chargeback Rows ({cbData.details.length})
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-800">
                                <thead className="bg-slate-950/60">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Client</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Agent</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Carrier</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Policy #</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Pol Status</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">AP</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Paid to Agent</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Agent Clawback</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-400 uppercase">Est. Cancelled Comm.</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Review</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase">Reason</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {cbData.details.map((d: any) => {
                                        const wasPaid = Number(d.paid_commission || 0) > 0;
                                        return (
                                            <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                                                <td className="px-4 py-3 text-sm font-medium text-slate-200 whitespace-nowrap">{d.client_name || '—'}</td>
                                                <td className="px-4 py-3 text-sm text-brand-accent font-mono text-xs whitespace-nowrap">{d.agent_name}</td>
                                                <td className="px-4 py-3 text-sm text-slate-300 whitespace-nowrap">{d.carrier_name}</td>
                                                <td className="px-4 py-3 text-sm font-mono text-xs text-slate-300">{d.policy_number || '—'}</td>
                                                <td className="px-4 py-3 text-sm">
                                                    <Badge variant={d.policy_status === 'CANCELLED' ? 'issue' : 'neutral'}>{(d.policy_status || 'UNKNOWN').replace('_', ' ')}</Badge>
                                                </td>
                                                <td className="px-4 py-3 text-sm text-right font-mono text-slate-500 line-through">${Number(d.ap || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="px-4 py-3 text-sm text-right font-mono text-slate-500">${Number(d.paid_commission || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="px-4 py-3 text-sm text-right font-mono">
                                                    {wasPaid
                                                        ? <span className="font-bold text-rose-400">-${Number(d.paid_commission).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                        : <span className="text-slate-500">$0.00</span>
                                                    }
                                                </td>
                                                <td className="px-4 py-3 text-sm text-right font-mono">
                                                    {Number(d.agent_commission_amount || 0) > 0
                                                        ? <span className="text-slate-500">${Number(d.agent_commission_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                        : <span className="text-slate-600">—</span>
                                                    }
                                                </td>
                                                <td className="px-4 py-3 text-sm">
                                                    <Badge variant={d.comp_status === 'NEEDS_REVIEW' ? 'review' : 'neutral'}>{(d.comp_status || '').replace('_', ' ')}</Badge>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-amber-300 max-w-[200px] truncate font-medium" title={d.review_reason || ''}>{d.review_reason || '—'}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
                )}
            </div>
            ) : null}
        </div>
    );
}
