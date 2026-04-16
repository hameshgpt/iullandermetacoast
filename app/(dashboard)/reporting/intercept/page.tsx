'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { FilterBar } from '@/components/ui/filter-bar';
import { ErrorState } from '@/components/ui/error-state';
import { Download, Target, BarChart2, Users, Layers, TrendingUp } from 'lucide-react';
import { hasCapability, useUser } from '@/hooks/use-user';
import type { InterceptGroupRow, DealGrainRow } from '@/lib/repositories/intercept.repo';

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

// ─────────────────────────────────────────────
// FORMATTING HELPERS
// ─────────────────────────────────────────────
const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`;
const pct = (n: number) => `${n}%`;

// ─────────────────────────────────────────────
// COMMON STYLES
// ─────────────────────────────────────────────
const tableHeaderClass = "px-6 py-3.5 text-[12px] font-medium text-slate-400 tracking-wide bg-[#fafafb]";
const tableWrapperClass = "bg-transparent rounded-2xl border border-slate-200 border-dashed sys-tbl-shell overflow-hidden";

// ─────────────────────────────────────────────
// STAT BAR
// ─────────────────────────────────────────────
function StatBar({ totals }: { totals: any }) {
    const stats = [
        { label: 'Sold Deals', value: totals.applications?.toLocaleString() },
        { label: 'Policies', value: totals.policies_placed?.toLocaleString() },
        { label: 'Place %', value: pct(totals.placement_rate ?? 0) },
        { label: 'Written Premium', value: fmt(totals.annual_premium ?? 0) },
        { label: 'Placed Premium', value: fmt(totals.placed_premium ?? 0), highlight: 'emerald' },
        { label: 'Agency Gross', value: fmt(totals.est_agency_gross ?? 0) },
        { label: 'Agent Comm', value: fmt(totals.est_agent_commission ?? 0) },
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

// ─────────────────────────────────────────────
// GROUPED TABLE
// ─────────────────────────────────────────────
interface GroupedTableProps {
    rows: InterceptGroupRow[];
    mode: 'carrier' | 'campaign' | 'carrier_campaign';
    isLoading: boolean;
}

function GroupedTable({ rows, mode, isLoading }: GroupedTableProps) {
    if (isLoading) return <TableSkeleton />;
    if (!rows?.length) return <EmptyTableState />;

    return (
        <div className={tableWrapperClass}>
            <div className="overflow-x-auto">
                <table className="min-w-full text-left align-middle border-collapse">
                    <thead className="border-b border-slate-100">
                        <tr>
                            {mode === 'carrier' && <th className={`${tableHeaderClass} whitespace-nowrap`}>Previous Carrier</th>}
                            {mode === 'campaign' && <th className={`${tableHeaderClass} whitespace-nowrap`}>Campaign</th>}
                            {mode === 'carrier_campaign' && <>
                                <th className={`${tableHeaderClass} whitespace-nowrap`}>Previous Carrier</th>
                                <th className={`${tableHeaderClass} whitespace-nowrap`}>Campaign</th>
                            </>}
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Sold Deals</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`} title="Total policies written across all applications in this group">Policies</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`} title="% of sold applications that produced at least one IN_FORCE policy">Place %</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Written Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Pl Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Agency Gross</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Agent Comm</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Net Margin</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Paid</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>CB</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-50">
                        {rows.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                {(mode === 'carrier' || mode === 'carrier_campaign') && (
                                    <td className="px-6 py-4 font-medium text-[14px] text-slate-800 whitespace-nowrap max-w-[180px] truncate">{row.group_key}</td>
                                )}
                                {(mode === 'campaign' || mode === 'carrier_campaign') && (
                                    <td className="px-6 py-4 font-medium text-[14px] text-slate-800 whitespace-nowrap max-w-[180px] truncate">{mode === 'carrier_campaign' ? row.group_key_2 : row.group_key}</td>
                                )}
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-500">{row.application_count}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium text-slate-500">{row.policy_count}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium">
                                    <span className={row.placement_rate >= 50 ? 'text-emerald-700' : row.placement_rate >= 25 ? 'text-amber-600' : 'text-slate-400'}>
                                        {pct(row.placement_rate)}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.annual_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-emerald-700">{fmt(row.placed_premium)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-800">{fmt(row.est_agency_gross)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.est_agent_commission)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-900">{fmt(row.est_net_margin)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium tracking-tight text-slate-500">{fmt(row.paid_commission)}</td>
                                <td className="px-6 py-4 text-[14px] text-right font-medium">
                                    {row.chargeback_count > 0
                                        ? <span className="text-red-500">{row.chargeback_count}</span>
                                        : <span className="text-slate-300">—</span>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────
// DEAL GRAIN DETAIL TABLE
// ─────────────────────────────────────────────
function DealGrainTable({ rows, isLoading }: { rows: DealGrainRow[]; isLoading: boolean }) {
    if (isLoading) return <TableSkeleton />;
    if (!rows?.length) return <EmptyTableState />;
    return (
        <div className={tableWrapperClass}>
            <div className="overflow-x-auto">
                <table className="min-w-full text-left align-middle border-collapse">
                    <thead className="border-b border-slate-100">
                        <tr>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Date</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Campaign</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Prev Carrier</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Agent</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Product</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Pol Status</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Written Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Pl Prem</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Net Margin</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>CB</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-50">
                        {rows.map(r => (
                            <tr key={r.application_id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4 text-[13px] text-slate-400 whitespace-nowrap">{new Date(r.application_created_at).toLocaleDateString()}</td>
                                <td className="px-6 py-4 text-[14px] text-slate-800 font-medium max-w-[130px] truncate">{r.utm_campaign}</td>
                                <td className="px-6 py-4 text-[14px] text-slate-700 font-medium max-w-[130px] truncate">{r.previous_carrier_name}</td>
                                <td className="px-6 py-4 text-[14px] text-slate-600 max-w-[120px] truncate">{r.agent_name ?? '—'}</td>
                                <td className="px-6 py-4 text-[13px] text-slate-500">{r.product_type ?? '—'}</td>
                                <td className="px-6 py-4"><StatusPill value={r.policy_status} /></td>
                                <td className="px-6 py-4 text-[14px] text-right tracking-tight font-medium text-slate-500">{fmt(Number(r.annual_premium))}</td>
                                <td className="px-6 py-4 text-[14px] text-right tracking-tight font-medium text-emerald-700">{fmt(Number(r.placed_annual_premium))}</td>
                                <td className="px-6 py-4 text-[14px] text-right tracking-tight font-medium text-slate-900">{fmt(Number(r.est_net_margin))}</td>
                                <td className="px-6 py-4 text-[13px] text-center font-medium">
                                    {r.is_chargeback ? <span className="text-red-500">CB</span> : <span className="text-slate-300">—</span>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function StatusPill({ value }: { value: string }) {
    const color =
        value === 'IN_FORCE' || value === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
        value === 'PENDING_OPS_VERIFICATION' ? 'bg-amber-50 text-amber-700 border-amber-200' :
        value === 'NO_POLICY' || value === 'NO_COMMISSION' ? 'bg-slate-50 text-slate-400 border-slate-200' :
        value === 'CHARGEBACK' || value === 'DECLINED' ? 'bg-red-50 text-red-600 border-red-200' :
        'bg-slate-50 text-slate-500 border-slate-200';
    return <span className={`text-[11px] font-medium px-2.5 py-1 rounded-full border whitespace-nowrap ${color}`}>{value.replace(/_/g, ' ')}</span>;
}

function TableSkeleton() {
    return (
        <div className={tableWrapperClass}>
            <div className="animate-pulse">
                {[0,1,2,3,4].map(i => (
                    <div key={i} className="flex gap-6 px-6 py-5 border-b border-slate-50">
                        <div className="h-2.5 bg-slate-100 rounded w-1/5" />
                        <div className="h-2.5 bg-slate-100 rounded w-1/5" />
                        <div className="h-2.5 bg-slate-100 rounded w-1/5" />
                        <div className="h-2.5 bg-slate-100 rounded w-1/5" />
                    </div>
                ))}
            </div>
        </div>
    );
}

function EmptyTableState() {
    return (
        <div className={tableWrapperClass}>
            <div className="py-16 px-6 text-center flex flex-col items-center">
                <BarChart2 className="w-8 h-8 text-slate-300 mx-auto mb-3 opacity-30" />
                <p className="text-[14px] font-medium text-slate-600 mb-0.5">No attribution data available.</p>
                <p className="text-[13px] text-slate-400">Widen the date range or clear active filters to discover trends.</p>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────
// TABS
// ─────────────────────────────────────────────
const TABS = [
    { id: 'carrier', label: 'By Prev Carrier', icon: Users },
    { id: 'campaign', label: 'By Campaign', icon: Target },
    { id: 'carrier_campaign', label: 'Carrier × Campaign', icon: Layers },
    { id: 'grain', label: 'Deal Detail', icon: BarChart2 }
] as const;

type TabId = typeof TABS[number]['id'];

// ─────────────────────────────────────────────
// PAGE
// ─────────────────────────────────────────────
export default function InterceptReportingPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const isOps = hasCapability(user, ['OPS', 'ADMIN']);
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const period = searchParams.get('period') || 'ALL_TIME';
    const dateBasis = searchParams.get('dateBasis') || 'APPLICATION_SUBMITTED';
    const campaign = searchParams.get('campaign') || '';
    const previousCarrier = searchParams.get('previousCarrier') || '';
    const activeTab = (searchParams.get('tab') || 'carrier') as TabId;

    const [localCampaign, setLocalCampaign] = React.useState(campaign);
    const [localCarrier, setLocalCarrier] = React.useState(previousCarrier);

    const typingCampaignRef = React.useRef<NodeJS.Timeout | null>(null);
    const typingCarrierRef = React.useRef<NodeJS.Timeout | null>(null);

    React.useEffect(() => {
        if (!typingCampaignRef.current && localCampaign !== campaign) setLocalCampaign(campaign);
    }, [campaign, localCampaign]);

    React.useEffect(() => {
        if (!typingCarrierRef.current && localCarrier !== previousCarrier) setLocalCarrier(previousCarrier);
    }, [previousCarrier, localCarrier]);

    const updateUrl = (updates: Record<string, string>, replace = false) => {
        const p = new URLSearchParams(Array.from(searchParams.entries()));
        Object.entries(updates).forEach(([k, v]) => {
            if (v) p.set(k, v); else p.delete(k);
        });
        const urlStr = `${pathname}?${p.toString()}`;
        if (replace) router.replace(urlStr, { scroll: false });
        else router.push(urlStr, { scroll: false });
    };

    const handleCampaignChange = (val: string) => {
        setLocalCampaign(val);
        if (typingCampaignRef.current) clearTimeout(typingCampaignRef.current);
        typingCampaignRef.current = setTimeout(() => {
            updateUrl({ campaign: val }, true);
            typingCampaignRef.current = null;
        }, 400);
    };

    const handleCarrierChange = (val: string) => {
        setLocalCarrier(val);
        if (typingCarrierRef.current) clearTimeout(typingCarrierRef.current);
        typingCarrierRef.current = setTimeout(() => {
            updateUrl({ previousCarrier: val }, true);
            typingCarrierRef.current = null;
        }, 400);
    };

    const filters = {
        period,
        dateBasis,
        ...(campaign ? { campaign } : {}),
        ...(previousCarrier ? { previousCarrier } : {})
    };

    const { data: resp, isLoading, isError, error } = useQuery({
        queryKey: ['reporting', 'intercept', filters],
        queryFn: () => {
            const p = new URLSearchParams(filters as any);
            return apiClient<any>(`/api/admin/reporting/intercept?${p.toString()}`);
        },
        enabled: isOps
    });

    if (isUserLoading) return null;

    if (!isOps) {
        return (
            <div className="flex flex-col items-center justify-center py-24 text-center">
                <Target className="w-10 h-10 text-slate-300 mb-4" />
                <h1 className="text-xl font-bold text-slate-700 mb-1">Restricted</h1>
                <p className="text-slate-500 text-sm">Attribution reporting is restricted to operations staff.</p>
            </div>
        );
    }

    if (isError) return <ErrorState message={(error as any)?.message} />;

    const report = resp?.data;
    const totals = report?.totals ?? {};
    const byCarrier: InterceptGroupRow[] = report?.by_carrier ?? [];
    const byCampaign: InterceptGroupRow[] = report?.by_campaign ?? [];
    const byCarrierCampaign: InterceptGroupRow[] = report?.by_carrier_campaign ?? [];
    const dealRows: DealGrainRow[] = report?.rows ?? [];

    const exportGrouped = (rows: InterceptGroupRow[], mode: string) => {
        exportCsv(rows, [
            { label: 'Group', key: 'group_key' },
            ...(mode === 'carrier_campaign' ? [{ label: 'Campaign', key: 'group_key_2' }] : []),
            { label: 'Sold Deals', key: 'application_count' },
            { label: 'Policies', key: 'policy_count' },
            { label: 'Placement %', key: 'placement_rate', format: pct },
            { label: 'Written Premium', key: 'annual_premium', format: fmt },
            { label: 'Placed Premium', key: 'placed_premium', format: fmt },
            { label: 'Agency Gross', key: 'est_agency_gross', format: fmt },
            { label: 'Agent Comm', key: 'est_agent_commission', format: fmt },
            { label: 'Net Margin', key: 'est_net_margin', format: fmt },
            { label: 'Paid', key: 'paid_commission', format: fmt },
            { label: 'Chargebacks', key: 'chargeback_count' }
        ], `Attribution_${mode}_${new Date().toISOString().slice(0,10)}.csv`);
    };

    const exportGrain = () => {
        exportCsv(dealRows, [
            { label: 'Date', key: 'application_created_at', format: v => new Date(v).toLocaleDateString() },
            { label: 'Campaign', key: 'utm_campaign' },
            { label: 'UTM Source', key: 'utm_source' },
            { label: 'UTM Medium', key: 'utm_medium' },
            { label: 'UTM Content', key: 'utm_content' },
            { label: 'fbclid', key: 'fbclid' },
            { label: 'Previous Carrier', key: 'previous_carrier_name' },
            { label: 'Agent', key: 'agent_name' },
            { label: 'Product', key: 'product_type' },
            { label: 'Pol Status', key: 'policy_status' },
            { label: 'Written Premium', key: 'annual_premium', format: fmt },
            { label: 'Placed Premium', key: 'placed_annual_premium', format: fmt },
            { label: 'Est Net Margin', key: 'est_net_margin', format: fmt },
            { label: 'Chargeback?', key: 'is_chargeback', format: v => v ? 'YES' : 'NO' }
        ], `Attribution_DealGrain_${new Date().toISOString().slice(0,10)}.csv`);
    };

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader
                title="Replacement Attribution"
                subtitle="Application-grain campaign and carrier performance."
            />

            <FilterBar
                searchPlaceholder="Search campaigns..."
                searchValue={localCampaign}
                onSearchChange={handleCampaignChange}
                filters={[
                    {
                        label: 'Date Basis',
                        value: dateBasis,
                        onChange: v => updateUrl({ dateBasis: v }),
                        options: [
                            { label: 'Application Date', value: 'APPLICATION_SUBMITTED' },
                            { label: 'Lead Ingest Date', value: 'LEAD_CREATED' },
                            { label: 'Policy Written Date', value: 'POLICY_WRITTEN' },
                            { label: 'Settlement Date', value: 'COMMISSION_SETTLED' }
                        ]
                    },
                    {
                        label: 'Period',
                        value: period,
                        onChange: v => updateUrl({ period: v }),
                        options: [
                            { label: 'Today', value: 'DAY' },
                            { label: 'This Week', value: 'WEEK' },
                            { label: 'This Month', value: 'MONTH' },
                            { label: 'This Year', value: 'YEAR' },
                            { label: 'All Time', value: 'ALL_TIME' }
                        ]
                    }
                ]}
            />

            {/* Sticky Summary */}
            {!isLoading && !!report && <StatBar totals={totals} />}

            {/* Tabs & Content Container */}
            <div>
                <div className="flex items-center gap-1 mb-6 border-b border-slate-200">
                    {TABS.map(tab => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => updateUrl({ tab: tab.id })}
                                className={`flex items-center gap-2 px-5 py-3 text-[13px] transition-all border-b-2 -mb-px ${
                                    active
                                        ? 'border-brand-navy text-slate-900 font-medium'
                                        : 'border-transparent text-slate-500 font-medium hover:text-slate-800'
                                }`}
                            >
                                <Icon className="w-4 h-4" />
                                {tab.label}
                            </button>
                        );
                    })}

                    {/* Export button aligned right */}
                    <div className="ml-auto pb-1.5 flex items-center gap-4">
                        <input
                            type="text"
                            value={localCarrier}
                            onChange={e => handleCarrierChange(e.target.value)}
                            placeholder="Prior Carrier..."
                            className="w-40 px-3 py-1.5 bg-transparent border-0 border-b border-slate-200 text-[13px] font-medium placeholder:text-slate-400 focus:outline-none focus:border-brand-navy transition-colors"
                        />
                        <button
                            onClick={() => {
                                if (activeTab === 'grain') exportGrain();
                                else if (activeTab === 'carrier') exportGrouped(byCarrier, 'by_carrier');
                                else if (activeTab === 'campaign') exportGrouped(byCampaign, 'by_campaign');
                                else exportGrouped(byCarrierCampaign, 'carrier_campaign');
                            }}
                            className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-slate-800 px-3 py-1.5 transition-colors"
                        >
                            <Download className="w-4 h-4" /> Export
                        </button>
                    </div>
                </div>

                {/* Tab content */}
                {activeTab === 'carrier' && (
                    <GroupedTable rows={byCarrier} mode="carrier" isLoading={isLoading} />
                )}
                {activeTab === 'campaign' && (
                    <GroupedTable rows={byCampaign} mode="campaign" isLoading={isLoading} />
                )}
                {activeTab === 'carrier_campaign' && (
                    <GroupedTable rows={byCarrierCampaign} mode="carrier_campaign" isLoading={isLoading} />
                )}
                {activeTab === 'grain' && (
                    <DealGrainTable rows={dealRows} isLoading={isLoading} />
                )}
            </div>
        </div>
    );
}
