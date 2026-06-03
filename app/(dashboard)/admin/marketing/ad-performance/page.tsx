'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { ErrorState } from '@/components/ui/error-state';
import { Download, RefreshCw, BarChart3, Clock, AlertCircle } from 'lucide-react';
import { hasCapability, useUser } from '@/hooks/use-user';
import type { AdPerformanceResponseDto, AdPerformanceRowDto } from '@/lib/validators/ad-performance';

// ─────────────────────────────────────────────
// CSV EXPORT
// ─────────────────────────────────────────────
function exportCsv(rows: any[], cols: { label: string; key: string; format?: (v: any, row?: any) => string }[], filename: string) {
    const header = cols.map(c => `"${c.label}"`).join(',');
    const body = rows.map(r =>
        cols.map(c => {
            const v = r[c.key];
            const s = c.format ? c.format(v, r) : (v === null || v === undefined ? '' : String(v));
            return `"${String(s).replace(/"/g, '""')}"`;
        }).join(',')
    );
    const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

const fmt = (n: number | null | undefined) => {
    if (n === null || n === undefined || isNaN(n)) return '$0';
    return `$${Math.round(n).toLocaleString()}`;
};

const tableHeaderClass = "px-6 py-3.5 text-[12px] font-medium text-slate-400 tracking-wide bg-slate-950/60";
const tableWrapperClass = "bg-slate-900 rounded-2xl border border-slate-800 sys-tbl-shell overflow-hidden shadow-xl";

function getFreshnessStatus(latestAttrDate?: string) {
    if (!latestAttrDate) return null;
    const attr = new Date(latestAttrDate);
    const now = new Date();
    const diffHours = (now.getTime() - attr.getTime()) / (1000 * 60 * 60);
    if (diffHours < 48) return { label: 'Fresh', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' };
    if (diffHours < 72) return { label: 'Delayed', color: 'text-amber-300 bg-amber-500/10 border-amber-500/30' };
    return { label: 'Stale', color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' };
}

function StatBar({ summary, groupBy, isAgencyLevel }: { summary: any | undefined, groupBy?: string, isAgencyLevel?: boolean }) {
    if (!summary) return null;
    const googleSpend = (summary as any).total_google_ads_spend || summary.total_spend;
    const agentSpend = (summary as any).agent_allocated_spend ?? summary.total_spend;
    const companySpend = (summary as any).company_review_spend ?? 0;

    // Agency owners see scoped labels — no global spend visibility
    const stats = isAgencyLevel ? [
        { label: 'Allocated Spend', value: fmt(googleSpend) },
        { label: 'Qualified Calls', value: summary.total_qualified_calls.toLocaleString() },
        { label: 'Cost / Qual Call', value: fmt(summary.blended_cost_per_qualified_call) },
        { label: 'Sold Deals', value: summary.total_sold_deals.toLocaleString() },
        { label: 'CPA', value: fmt(summary.blended_cpa), highlight: 'navy' },
        { label: 'Written Premium', value: fmt(summary.total_written_premium), highlight: 'emerald' },
    ] : [
        { label: 'Total Google Ads Spend', value: fmt(googleSpend) },
        ...(groupBy !== 'campaign' ? [
            { label: 'Agent Allocated Spend', value: fmt(agentSpend) },
        ] : []),
        { label: 'Sold Deals', value: summary.total_sold_deals.toLocaleString() },
        { label: 'Spend / Sold Deal', value: fmt(summary.blended_cpa), highlight: 'navy' },
        { label: 'Qualified Calls', value: summary.total_qualified_calls.toLocaleString() },
        { label: 'Cost / Qual Call', value: fmt(summary.blended_cost_per_qualified_call) },
        { label: 'Written Premium', value: fmt(summary.total_written_premium), highlight: 'emerald' },
        { label: 'Paid Commission', value: fmt(summary.total_paid_commission) },
        { label: 'Net Margin', value: fmt(summary.total_net_margin), highlight: 'navy' },
        { label: 'Margin / $ Spent', value: `$${(summary.blended_margin_per_dollar_spent || 0).toFixed(2)}` },
        ...(companySpend > 0 ? [
            { label: 'Company Review Spend', value: fmt(companySpend) }
        ] : []),
    ];
    
    const freshness = getFreshnessStatus(summary.latest_attribution_date);
    const syncMins = summary.last_sync_time ? Math.round((Date.now() - new Date(summary.last_sync_time).getTime()) / 60000) : 0;
    const syncText = syncMins === 0 ? 'just now' : `${syncMins} min ago`;

    return (
        <div className="pt-2 pb-6 mb-2">
            <div className="flex flex-wrap items-center gap-x-10 gap-y-6 px-2 overflow-x-auto mb-4">
                {stats.map(s => (
                    <div key={s.label} className="flex-shrink-0">
                        <p className="text-[12px] font-medium text-slate-400 tracking-wide mb-1.5 opacity-90">{s.label}</p>
                        <p className={`text-2xl tracking-tight font-medium ${s.highlight === 'emerald' ? 'text-emerald-400' : s.highlight === 'navy' ? 'text-slate-100' : 'text-slate-200'}`}>
                            {s.value}
                        </p>
                    </div>
                ))}
            </div>
            {/* Google Ads sync metadata — only visible to global admins */}
            {!isAgencyLevel && (summary.last_sync_time || summary.latest_attribution_date) && (
                <div className="px-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-slate-500">
                    {summary.latest_attribution_date && freshness && (
                        <div className="flex items-center gap-2">
                            <span>Latest Spend Date: <strong className="text-slate-400 font-medium">{new Date(summary.latest_attribution_date).toLocaleDateString()}</strong></span>
                            <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${freshness.color}`}>{freshness.label}</span>
                        </div>
                    )}
                    {summary.last_sync_time && (
                        <div className="flex items-center gap-2">
                            <span>Google Ads Spend Sync: <strong className="text-slate-400 font-medium">{new Date(summary.last_sync_time).toLocaleString()}</strong></span>
                            <span className="flex items-center gap-1 text-slate-500"><Clock className="w-3 h-3" /> Updated {syncText}</span>
                        </div>
                    )}
                    {!summary.last_sync_time && (
                        <div className="flex items-center gap-2">
                            <span className="text-rose-400 font-medium">⚠ No Google Ads webhook data received yet</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function TableSkeleton() {
    return (
        <div className={tableWrapperClass}>
            <div className="p-8 space-y-4">
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-10 bg-slate-700 rounded animate-pulse" />
                ))}
            </div>
        </div>
    );
}

function EmptyTableState({ isAgencyLevel }: { isAgencyLevel?: boolean }) {
    return (
        <div className={tableWrapperClass}>
            <div className="py-24 flex flex-col items-center justify-center text-center px-6">
                <div className="w-14 h-14 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center mb-4 shadow-sm animate-pulse">
                    <BarChart3 className="w-6 h-6 text-slate-500" />
                </div>
                <p className="text-[15px] font-semibold text-slate-200 leading-tight">
                    {isAgencyLevel ? 'No ad performance data for your agency yet' : 'No mapped ad performance data found'}
                </p>
                <p className="text-[13px] text-slate-400 mt-2 max-w-md mx-auto leading-relaxed">
                    {isAgencyLevel 
                        ? 'Spend allocation will appear here once calls are attributed to your agents.'
                        : <>Imported Google Ads spend may be waiting in Paid Media Mapping &rarr; Unmapped Spend.</>}
                </p>
                {!isAgencyLevel && (
                    <div className="mt-6">
                        <Link
                            href="/admin/marketing/mapping"
                            className="inline-flex items-center justify-center px-5 py-2.5 text-[13px] font-semibold text-white bg-emerald-500 hover:bg-emerald-600 transition-all rounded-xl shadow-sm hover:shadow active:scale-95 duration-150"
                        >
                            View Unmapped Spend
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}

function AdPerformanceTable({ rows, isLoading, groupBy, isAgencyLevel }: { rows: AdPerformanceRowDto[] | undefined, isLoading: boolean, groupBy: 'agent' | 'campaign', isAgencyLevel?: boolean }) {
    if (isLoading) return <TableSkeleton />;
    if (!rows?.length) return <EmptyTableState isAgencyLevel={isAgencyLevel} />;

    return (
        <div className={tableWrapperClass}>
            <div className="overflow-x-auto">
                <table className="min-w-full text-left align-middle border-collapse">
                    <thead className="border-b border-slate-800">
                        <tr>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>
                                {groupBy === 'campaign' ? 'Campaign / Carrier' : 'Agent'}
                            </th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Spend</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Calls</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Qual Calls</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Deals</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>CPA</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Cost/Qual Call</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Written Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Paid Comm</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Net Margin</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Margin / $</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-800">
                        {rows.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                                <td className="px-6 py-4 font-medium text-[14px] text-slate-200 whitespace-nowrap">
                                    {row.first_name} {row.last_name}
                                </td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-400">{fmt(row.spend_attributed)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-400">{row.calls_attributed}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-400">{row.qualified_calls_attributed}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-400">{row.sold_deals_attributed}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-400">
                                    {row.sold_deals_attributed === 0 && row.spend_attributed > 0 ? (
                                        <span className="text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full whitespace-nowrap">
                                            Pending Call Attrib
                                        </span>
                                    ) : fmt(row.cpa)}
                                </td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-400">
                                    {row.qualified_calls_attributed === 0 && row.spend_attributed > 0 ? (
                                        <span className="text-[11px] font-semibold text-slate-400 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full whitespace-nowrap">
                                            Pending
                                        </span>
                                    ) : fmt(row.cost_per_qualified_call)}
                                </td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-400">{fmt(row.written_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-400">{fmt(row.paid_commission)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-400">{fmt(row.net_margin)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-500">${(row.margin_per_dollar_spent || 0).toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function AdPerformancePage() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { data: user, isLoading: userLoading } = useUser();
    const [groupBy, setGroupBy] = React.useState<'agent' | 'campaign'>('agent');

    const filters = React.useMemo(() => ({
        dateFrom: searchParams.get('dateFrom') || '',
        dateTo: searchParams.get('dateTo') || '',
        agentId: searchParams.get('agentId') || '',
        period: searchParams.get('period') || 'all'
    }), [searchParams]);

    const { data: res, isLoading, refetch, isRefetching } = useQuery({
        queryKey: ['admin_ad_performance', filters, groupBy],
        queryFn: () => {
            const p = new URLSearchParams(filters as any);
            p.set('groupBy', groupBy);
            return apiClient<AdPerformanceResponseDto>(`/api/admin/ad-performance?${p.toString()}`);
        },
        enabled: hasCapability(user, ['ADMIN', 'OPS']) || ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user?.membership_role || ''),
        refetchInterval: 5 * 60 * 1000, // Auto-refresh every 5 minutes
    });

    const isAuthorized = hasCapability(user, ['ADMIN', 'OPS']) || ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user?.membership_role || '');
    const isAgencyLevel = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user?.membership_role || '');

    const handleExport = () => {
        if (!res?.data?.rows) return;
        
        const cols = [
            { label: 'Agent', key: 'first_name', format: (_: any, r: any) => `${r.first_name} ${r.last_name}` },
            { label: 'Spend', key: 'spend_attributed' },
            { label: 'Calls', key: 'calls_attributed' },
            { label: 'Qualified Calls', key: 'qualified_calls_attributed' },
            { label: 'Sold Deals', key: 'sold_deals_attributed' },
            { label: 'CPA', key: 'cpa' },
            { label: 'Cost Per Qual Call', key: 'cost_per_qualified_call' },
            { label: 'Written Premium', key: 'written_premium' },
            { label: 'Paid Commission', key: 'paid_commission' },
            { label: 'Net Margin', key: 'net_margin' },
            { label: 'Margin Per $', key: 'margin_per_dollar_spent' }
        ];

        exportCsv(res.data.rows, cols, 'Ad_Performance_Report.csv');
    };

    if (userLoading) return null;
    if (!isAuthorized) return <ErrorState message="You do not have permission to view Ad Performance." />;

    const currentPeriod = filters.period;
    const hasCustomDates = !!(filters.dateFrom || filters.dateTo);

    const handlePeriodChange = (p: string) => {
        const sp = new URLSearchParams(searchParams.toString());
        sp.set('period', p);
        sp.delete('dateFrom');
        sp.delete('dateTo');
        router.push(`${pathname}?${sp.toString()}`);
    };

    return (
        <div>            <div className="mt-8 mb-4">
                <StatBar summary={res?.data?.summary} groupBy={groupBy} isAgencyLevel={isAgencyLevel} />
            </div>

            <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto">
                    <div className={`flex items-center gap-1 bg-slate-800 p-1 rounded-xl overflow-x-auto ${hasCustomDates ? 'opacity-50 pointer-events-none' : ''}`}>
                        {[
                            { id: 'today', label: 'Today' },
                            { id: 'week', label: 'Week' },
                            { id: 'month', label: 'Month' },
                            { id: 'all', label: 'All Time' }
                        ].map(p => (
                            <button
                                key={p.id}
                                onClick={() => handlePeriodChange(p.id)}
                                className={`px-4 py-1.5 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap ${currentPeriod === p.id && !hasCustomDates ? 'bg-slate-700 text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'}`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl overflow-x-auto">
                        {[
                            { id: 'agent', label: 'Group by Agent' },
                            { id: 'campaign', label: 'Group by Campaign/Carrier' }
                        ].map(g => (
                            <button
                                key={g.id}
                                onClick={() => setGroupBy(g.id as any)}
                                className={`px-4 py-1.5 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap ${groupBy === g.id ? 'bg-slate-700 text-slate-100 shadow-sm' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'}`}
                            >
                                {g.label}
                            </button>
                        ))}
                    </div>
                </div>
                
                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                    <button
                    onClick={() => refetch()}
                    disabled={isLoading || isRefetching}
                    className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-slate-400 bg-transparent border border-slate-700 hover:border-emerald-400 hover:text-emerald-400 transition-colors rounded-xl disabled:opacity-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
                <button
                    onClick={handleExport}
                    disabled={isLoading || !res?.data}
                    className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-slate-400 bg-transparent border border-slate-700 hover:border-emerald-400 hover:text-emerald-400 transition-colors rounded-xl disabled:opacity-50"
                >
                    <Download className="w-3.5 h-3.5" />
                    Export Data (CSV)
                </button>
                </div>
            </div>

            {/* Unmapped spend banner — global admin only */}
            {!isAgencyLevel && res?.data?.summary && res?.data?.summary?.has_unmapped_spend && (
                <div className="mb-6 p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl hover:shadow transition-shadow">
                    <div className="flex gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0 text-amber-300">
                            <AlertCircle className="w-6 h-6 animate-pulse" />
                        </div>
                        <div>
                            <h4 className="text-[15px] font-semibold text-slate-200">Unmapped Google Ads Spend Waiting</h4>
                            <p className="text-[13px] text-slate-400 mt-1 max-w-2xl leading-relaxed">
                                Google Ads spend has been imported, but it has not been mapped to an agent or organization yet. Go to Paid Media Mapping to assign campaigns.
                            </p>
                            <div className="flex gap-6 mt-3 text-[12px] font-medium text-slate-400">
                                <span>Unmapped Spend: <strong className="text-amber-300 font-semibold">{fmt(res.data.summary.unallocated_spend_total)}</strong></span>
                                <span>Unmapped Rows: <strong className="text-amber-300 font-semibold">{res.data.summary.unallocated_spend_count}</strong></span>
                            </div>
                        </div>
                    </div>
                    <Link
                        href="/admin/marketing/mapping?tab=unmapped"
                        className="inline-flex items-center justify-center px-5 py-2.5 text-[13px] font-semibold text-white bg-emerald-500 hover:bg-emerald-600 transition-all rounded-xl shadow-sm hover:shadow whitespace-nowrap active:scale-95 duration-150"
                    >
                        View Unmapped Spend
                    </Link>
                </div>
            )}

            {/* Company review/unattributed info — global admin only */}
            {!isAgencyLevel && groupBy === 'agent' && res?.data?.rows?.some(r => r.agent_id === null) && (
                <div className="mb-6 p-4 rounded-2xl bg-emerald-400/5 border border-emerald-400/10 flex items-center gap-3 shadow-sm">
                    <AlertCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <p className="text-[13px] text-slate-300 font-medium">
                        Company ad spend is mapped at the campaign level. Agent-level CPA is pending call report attribution.
                    </p>
                </div>
            )}

            <AdPerformanceTable rows={res?.data?.rows} isLoading={isLoading} groupBy={groupBy} isAgencyLevel={isAgencyLevel} />
            <div className="h-32" />
        </div>
    );
}
