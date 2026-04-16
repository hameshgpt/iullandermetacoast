'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { FilterBar } from '@/components/ui/filter-bar';
import { ErrorState } from '@/components/ui/error-state';
import { Download, Repeat, Flame, Link2, FileText, ChevronRight } from 'lucide-react';
import { hasCapability, useUser } from '@/hooks/use-user';
import type { CarrierFlipGroupRow, CarrierFlipDealGrainRow } from '@/lib/repositories/carrier-flips.repo';

// ─────────────────────────────────────────────
// CSV EXPORT
// ─────────────────────────────────────────────
function exportCsv(rows: any[], cols: { label: string; key: string; format?: (v: any) => string }[], filename: string) {
    const header = cols.map(c => `"${c.label}"`).join(',');
    const body = rows.map(r =>
        cols.map(c => {
            const v = r[c.key];
            const s = c.format ? c.format(v) : (v === null || v === undefined ? '' : String(v));
            return `"${String(s).replace(/"/g, '""')}"`;
        }).join(',')
    );
    const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`;
const pct = (n: number) => `${n}%`;

// ─────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────
const tableHeaderClass = "px-6 py-3.5 text-[12px] font-medium text-slate-400 tracking-wide bg-[#fafafb]";
const tableWrapperClass = "bg-transparent rounded-2xl border border-slate-200 border-dashed sys-tbl-shell overflow-hidden";

// ─────────────────────────────────────────────
// COMPONENTS
// ─────────────────────────────────────────────
function StatBar({ totals }: { totals: any }) {
    if (!totals) return null;
    const stats = [
        { label: 'Sold Deals', value: totals.applications?.toLocaleString() },
        { label: 'Policies', value: totals.policies_placed?.toLocaleString() },
        { label: 'Written Premium', value: fmt(totals.written_premium ?? 0) },
        { label: 'Placed Premium', value: fmt(totals.placed_premium ?? 0), highlight: 'emerald' },
        { label: 'Avg Premium', value: fmt(totals.avg_premium ?? 0) },
        { label: 'Median Premium', value: fmt(totals.median_premium ?? 0) },
        { label: 'Net Margin', value: fmt(totals.est_net_margin ?? 0), highlight: 'navy' },
        { label: 'Paid Commission', value: fmt(totals.paid_commission ?? 0) },
        { label: 'Chargebacks', value: totals.chargeback_count?.toLocaleString() || '0' }
    ];
    return (
        <div className="pt-2 pb-6 mb-2 flex flex-wrap items-center gap-x-10 gap-y-6 px-2 overflow-x-auto">
            {stats.map(s => (
                <div key={s.label} className="flex-shrink-0">
                    <p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1.5 opacity-90">{s.label}</p>
                    <p className={`text-2xl tracking-tight font-medium ${s.highlight === 'emerald' ? 'text-emerald-700' : s.highlight === 'navy' ? 'text-slate-900' : 'text-slate-800'}`}>
                        {s.value}
                    </p>
                </div>
            ))}
        </div>
    );
}

function InsightStrip({ data }: { data: any }) {
    if (!data || !data.by_pair) return null;
    
    // Threshold Guard (Requires minimum volume for best/worst to be mathematically significant)
    const robustPairs = data.by_pair.filter((r: CarrierFlipGroupRow) => r.application_count >= 3);
    const robustCarriers = data.by_new.filter((r: CarrierFlipGroupRow) => r.application_count >= 3);
    
    if (robustPairs.length === 0 || robustCarriers.length === 0) return null;

    const highestAvgPrem = [...robustCarriers].sort((a, b) => b.avg_written_premium - a.avg_written_premium)[0];
    const bestPlacement = [...robustPairs].sort((a, b) => b.placement_rate - a.placement_rate)[0];
    const bestNetMargin = [...robustPairs].sort((a, b) => b.avg_net_margin - a.avg_net_margin)[0];
    
    // For worst chargeback, find the highest rate. Note worst means highest.
    const worstChargeback = [...robustPairs].filter(r => r.chargeback_rate > 0).sort((a, b) => b.chargeback_rate - a.chargeback_rate)[0];

    const blocks = [
        { label: 'Highest Avg Premium Carrier', value: highestAvgPrem.group_key, sub: fmt(highestAvgPrem.avg_written_premium) },
        { label: 'Best Placement Rate Pair', value: `${bestPlacement.group_key} → ${bestPlacement.group_key_2}`, sub: pct(bestPlacement.placement_rate) },
        { label: 'Highest Net Margin Per Deal', value: `${bestNetMargin.group_key} → ${bestNetMargin.group_key_2}`, sub: fmt(bestNetMargin.avg_net_margin) },
    ];
    if (worstChargeback) {
        blocks.push({ label: 'Highest Chargeback Risk Pair', value: `${worstChargeback.group_key} → ${worstChargeback.group_key_2}`, sub: pct(worstChargeback.chargeback_rate) });
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {blocks.map((b, i) => (
                <div key={i} className="bg-transparent rounded-2xl border border-slate-200 border-dashed px-5 py-4 flex flex-col justify-between">
                    <p className="text-[12px] font-medium text-slate-500 tracking-wide mb-2 opacity-90">{b.label}</p>
                    <div>
                        <p className="text-sm font-semibold text-slate-800 line-clamp-1" title={b.value}>{b.value}</p>
                        <p className="text-sm text-emerald-700 font-medium tracking-tight">{b.sub}</p>
                    </div>
                </div>
            ))}
        </div>
    );
}

function GroupedTable({ rows, mode, isLoading }: { rows: CarrierFlipGroupRow[], mode: 'previous' | 'new' | 'pair', isLoading: boolean }) {
    if (isLoading) return <TableSkeleton />;
    if (!rows?.length) return <EmptyTableState />;

    return (
        <div className={tableWrapperClass}>
            <div className="overflow-x-auto">
                <table className="min-w-full text-left align-middle border-collapse">
                    <thead className="border-b border-slate-100">
                        <tr>
                            {mode === 'previous' && <th className={`${tableHeaderClass} whitespace-nowrap`}>Previous Carrier</th>}
                            {mode === 'new' && <th className={`${tableHeaderClass} whitespace-nowrap`}>New Carrier</th>}
                            {mode === 'pair' && <>
                                <th className={`${tableHeaderClass} whitespace-nowrap`}>Previous Carrier</th>
                                <th className={`${tableHeaderClass} whitespace-nowrap`}>New Carrier</th>
                            </>}
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Sold Deals</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Policies</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Placement %</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Written Premium</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Placed Premium</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Avg Written Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Median Written Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Avg Placed Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Median Placed Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Smallest Premium</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Largest Premium</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Agent Commission</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Agency Gross</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Net Margin</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Margin %</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Paid Commission</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Chargebacks</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-50">
                        {rows.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                {(mode === 'previous' || mode === 'pair') && (
                                    <td className="px-6 py-4 font-medium text-[14px] text-slate-800 whitespace-nowrap max-w-[180px] truncate" title={row.group_key}>{row.group_key}</td>
                                )}
                                {(mode === 'new' || mode === 'pair') && (
                                    <td className="px-6 py-4 font-medium text-[14px] text-slate-800 whitespace-nowrap max-w-[180px] truncate" title={mode === 'pair' ? row.group_key_2 : row.group_key}>
                                        {mode === 'pair' ? row.group_key_2 : row.group_key}
                                    </td>
                                )}
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-500">{row.application_count}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-500">{row.policy_count}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium">
                                    <span className={row.placement_rate >= 50 ? 'text-emerald-700' : row.placement_rate >= 25 ? 'text-amber-600' : 'text-slate-400'}>
                                        {pct(row.placement_rate)}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.written_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-700">{fmt(row.placed_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.avg_written_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.median_written_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-700">{fmt(row.avg_placed_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-700">{fmt(row.median_placed_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-400">{fmt(row.smallest_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.largest_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.est_agent_commission)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-800">{fmt(row.est_agency_gross)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-900">{fmt(row.est_net_margin)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-400">{row.margin_pct}%</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.paid_commission)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium">
                                    {row.chargeback_count > 0 ? <span className="text-red-500 font-bold">{row.chargeback_count}</span> : <span className="text-slate-300">—</span>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function DealDetailTable({ rows, isLoading }: { rows: CarrierFlipDealGrainRow[], isLoading: boolean }) {
    if (isLoading) return <TableSkeleton />;
    if (!rows?.length) return <EmptyTableState />;

    return (
        <div className={tableWrapperClass}>
            <div className="overflow-x-auto">
                <table className="min-w-full text-left align-middle border-collapse">
                    <thead className="border-b border-slate-100">
                        <tr>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Date</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Previous Carrier</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>New Carrier</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Application Carrier</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Policy Carrier</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Agent</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Product</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Policy Status</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Commission Status</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Written Premium</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Placed Premium</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Agent Commission</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Agency Gross</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Net Margin</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Paid Commission</th>
                            <th className={`${tableHeaderClass} text-center whitespace-nowrap`}>Chargeback</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-50">
                        {rows.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4 text-[13px] text-slate-500 whitespace-nowrap">{new Date(row.application_created_at).toLocaleDateString()}</td>
                                <td className="px-6 py-4 font-semibold text-[13px] text-slate-800 whitespace-nowrap max-w-[140px] truncate" title={row.previous_carrier_name}>{row.previous_carrier_name}</td>
                                <td className="px-6 py-4 font-semibold text-[13px] text-brand-navy whitespace-nowrap max-w-[140px] truncate" title={row.new_carrier_name}>
                                    {row.is_multi_carrier_anomaly ? <span className="text-amber-600">Multi-Policy Anomaly</span> : row.new_carrier_name}
                                </td>
                                <td className="px-6 py-4 text-[13px] text-slate-400 whitespace-nowrap max-w-[120px] truncate">{row.application_carrier_name}</td>
                                <td className="px-6 py-4 text-[13px] text-slate-600 whitespace-nowrap max-w-[120px] truncate">{row.policy_carrier_name || '—'}</td>
                                <td className="px-6 py-4 text-[13px] text-emerald-700 font-medium whitespace-nowrap max-w-[140px] truncate">{row.agent_name || 'System Auth'}</td>
                                <td className="px-6 py-4 text-[13px] text-slate-500 whitespace-nowrap">{row.product_type}</td>
                                <td className="px-6 py-4 text-[12px]"><span className={`px-2.5 py-1 rounded-full font-medium border ${row.policy_status === 'IN_FORCE' || row.policy_status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{row.policy_status.replace(/_/g, ' ')}</span></td>
                                <td className="px-6 py-4 text-[12px]"><span className={`px-2.5 py-1 rounded-full font-medium border ${row.commission_status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{row.commission_status.replace(/_/g, ' ')}</span></td>
                                <td className="px-6 py-4 text-[13px] text-right tracking-tight text-slate-500">{fmt(row.annual_premium)}</td>
                                <td className="px-6 py-4 text-[13px] text-right font-medium tracking-tight text-emerald-700">{fmt(row.placed_annual_premium)}</td>
                                <td className="px-6 py-4 text-[13px] text-right tracking-tight text-slate-500">{fmt(row.est_agent_commission)}</td>
                                <td className="px-6 py-4 text-[13px] text-right font-medium tracking-tight text-slate-800">{fmt(row.est_agency_gross)}</td>
                                <td className="px-6 py-4 text-[13px] text-right font-medium tracking-tight text-slate-900">{fmt(row.est_net_margin)}</td>
                                <td className="px-6 py-4 text-[13px] text-right tracking-tight text-slate-500">{fmt(row.paid_commission)}</td>
                                <td className="px-6 py-4 text-center">
                                    {row.is_chargeback && <span className="text-red-500 font-bold block">CB</span>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function TableSkeleton() {
    return (
        <div className={tableWrapperClass}>
            <div className="p-8 space-y-4">
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
                ))}
            </div>
        </div>
    );
}

function EmptyTableState() {
    return (
        <div className={tableWrapperClass}>
            <div className="py-24 flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mb-3">
                    <Repeat className="w-6 h-6 text-slate-300" />
                </div>
                <p className="text-[14px] font-semibold text-slate-700">No Carrier Flips Found</p>
                <p className="text-[13px] text-slate-500 mt-1 max-w-sm">Adjust your filters to view performance metrics across previous and new carriers.</p>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────
// PAGE
// ─────────────────────────────────────────────
export default function CarrierFlipsAnalyticsPage() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { data: user, isLoading: userLoading } = useUser();
    const [activeTab, setActiveTab] = React.useState<'previous' | 'new' | 'pair' | 'deal'>('pair');

    const filters = React.useMemo(() => ({
        period: searchParams.get('period') || 'ALL_TIME',
        dateBasis: searchParams.get('dateBasis') || 'APPLICATION_SUBMITTED',
        previousCarrier: searchParams.get('previousCarrier') || '',
        newCarrier: searchParams.get('newCarrier') || '',
        agentId: searchParams.get('agentId') || '',
        productType: searchParams.get('productType') || '',
        policyStatus: searchParams.get('policyStatus') || '',
        commissionStatus: searchParams.get('commissionStatus') || ''
    }), [searchParams]);

    const { data: res, isLoading } = useQuery({
        queryKey: ['admin_carrier_flips', filters],
        queryFn: () => {
            const p = new URLSearchParams(filters as any);
            return apiClient<any>(`/api/admin/reporting/carrier-flips?${p.toString()}`);
        },
        enabled: hasCapability(user, ['ADMIN', 'OPS'])
    });

    const isAuthorized = hasCapability(user, ['ADMIN', 'OPS']);

    const handleExport = () => {
        if (!res?.data) return;
        
        const c_prev = [
            { label: 'Previous Carrier', key: 'group_key' },
            { label: 'Sold Deals', key: 'application_count' },
            { label: 'Policies', key: 'policy_count' },
            { label: 'Placement Rate (%)', key: 'placement_rate' },
            { label: 'Written Premium', key: 'written_premium' },
            { label: 'Placed Premium', key: 'placed_premium' },
            { label: 'Avg Written Premium', key: 'avg_written_premium' },
            { label: 'Median Written Premium', key: 'median_written_premium' },
            { label: 'Avg Placed Premium', key: 'avg_placed_premium' },
            { label: 'Median Placed Premium', key: 'median_placed_premium' },
            { label: 'Smallest Premium', key: 'smallest_premium' },
            { label: 'Largest Premium', key: 'largest_premium' },
            { label: 'Agent Comm', key: 'est_agent_commission' },
            { label: 'Agency Gross', key: 'est_agency_gross' },
            { label: 'Net Margin', key: 'est_net_margin' },
            { label: 'Margin %', key: 'margin_pct' },
            { label: 'Paid Commission', key: 'paid_commission' },
            { label: 'Chargebacks', key: 'chargeback_count' }
        ];

        const c_new = [{ label: 'New Carrier', key: 'group_key' }, ...c_prev.slice(1)];
        const c_pair = [{ label: 'Previous Carrier', key: 'group_key' }, { label: 'New Carrier', key: 'group_key_2' }, ...c_prev.slice(1)];
        const c_deal = [
            { label: 'Date', key: 'application_created_at' },
            { label: 'Previous Carrier', key: 'previous_carrier_name' },
            { label: 'New Carrier', key: 'new_carrier_name' },
            { label: 'Application Carrier', key: 'application_carrier_name' },
            { label: 'Policy Carrier', key: 'policy_carrier_name' },
            { label: 'Agent', key: 'agent_name' },
            { label: 'Product', key: 'product_type' },
            { label: 'Policy Status', key: 'policy_status' },
            { label: 'Commission Status', key: 'commission_status' },
            { label: 'Written Premium', key: 'annual_premium' },
            { label: 'Placed Premium', key: 'placed_annual_premium' },
            { label: 'Agent Comm', key: 'est_agent_commission' },
            { label: 'Agency Gross', key: 'est_agency_gross' },
            { label: 'Net Margin', key: 'est_net_margin' },
            { label: 'Paid Commission', key: 'paid_commission' },
            { label: 'Chargeback', key: 'is_chargeback' }
        ];

        let rows: any[] = [];
        let cols: { label: string, key: string }[] = [];
        let name = '';

        if (activeTab === 'previous') { rows = res.data.by_previous; cols = c_prev; name = 'Flip_By_Previous_Carrier.csv'; }
        if (activeTab === 'new') { rows = res.data.by_new; cols = c_new; name = 'Flip_By_New_Carrier.csv'; }
        if (activeTab === 'pair') { rows = res.data.by_pair; cols = c_pair; name = 'Flip_By_Carrier_Pair.csv'; }
        if (activeTab === 'deal') { rows = res.data.rows; cols = c_deal; name = 'Carrier_Flip_Deal_Detail.csv'; }

        exportCsv(rows, cols, name);
    };

    if (userLoading) return null;
    if (!isAuthorized) return <ErrorState message="You do not have permission to view carrier flip analytics." />;

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
            <EntityHeader 
                title="Carrier Flip Analytics" 
                subtitle="Analyze volume, quality, and margins across previous and new carrier replacements."
                backHref="/dashboard"
            />



            <div className="mt-8 mb-4">
                <StatBar totals={res?.data?.totals} />
            </div>

            <InsightStrip data={res?.data} />

            <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200">
                <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto -mb-[1px]">
                    {[
                        { id: 'previous', label: 'By Previous Carrier', icon: <FileText className="w-4 h-4" /> },
                        { id: 'new', label: 'By New Carrier', icon: <Flame className="w-4 h-4" /> },
                        { id: 'pair', label: 'By Carrier Pair', icon: <Link2 className="w-4 h-4" /> },
                        { id: 'deal', label: 'Deal Detail', icon: <ChevronRight className="w-4 h-4" /> }
                    ].map(t => (
                        <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id as any)}
                            className={`flex items-center gap-2 px-5 py-3 text-[13px] transition-all border-b-2 whitespace-nowrap ${
                                activeTab === t.id 
                                    ? 'border-brand-navy text-slate-900 font-medium' 
                                    : 'border-transparent text-slate-500 font-medium hover:text-slate-800'
                            }`}
                        >
                            {t.icon} {t.label}
                        </button>
                    ))}
                </div>
                
                <button
                    onClick={handleExport}
                    disabled={isLoading || !res?.data}
                    className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-slate-600 bg-transparent border border-slate-200 hover:border-brand-navy hover:text-brand-navy transition-colors rounded-xl mb-2"
                >
                    <Download className="w-3.5 h-3.5" />
                    Export Data (CSV)
                </button>
            </div>

            <div>
                {activeTab === 'previous' && <GroupedTable rows={res?.data?.by_previous} mode="previous" isLoading={isLoading} />}
                {activeTab === 'new' && <GroupedTable rows={res?.data?.by_new} mode="new" isLoading={isLoading} />}
                {activeTab === 'pair' && <GroupedTable rows={res?.data?.by_pair} mode="pair" isLoading={isLoading} />}
                {activeTab === 'deal' && <DealDetailTable rows={res?.data?.rows} isLoading={isLoading} />}
            </div>
            <div className="h-32" />
        </div>
    );
}
