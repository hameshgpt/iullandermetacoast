'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { ErrorState } from '@/components/ui/error-state';
import { Download, Activity } from 'lucide-react';
import { hasCapability, useUser } from '@/hooks/use-user';
import type { KeywordIntelligenceResponseDto } from '@/lib/validators/ad-performance';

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

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

const tableHeaderClass = "px-6 py-3.5 text-[12px] font-medium text-slate-400 tracking-wide bg-slate-950/60";
const tableWrapperClass = "bg-slate-900 rounded-2xl border border-slate-800 border-dashed sys-tbl-shell overflow-hidden shadow-xl";



function TableSkeleton() {
    return (
        <div className={tableWrapperClass}>
            <div className="p-8 space-y-4">
                {[...Array(5)].map((_, i) => (
                    <div key={i} className="h-10 bg-slate-800 rounded animate-pulse" />
                ))}
            </div>
        </div>
    );
}
const formatCurrency = (val: number) => `$${(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatNumber = (val: number) => (val || 0).toLocaleString();

function IntelligenceTable({ rows, isLoading }: { rows: any[] | undefined, isLoading: boolean }) {
    if (isLoading) return <div className="p-8 text-center text-slate-400">Loading data...</div>;

    return (
        <div className={tableWrapperClass}>
            <div className="overflow-x-auto">
                <table className="min-w-full text-left align-middle border-collapse">
                    <thead className="border-b border-slate-800">
                        <tr>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Campaign & Ad Group</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>Keyword</th>
                            <th className={`${tableHeaderClass} whitespace-nowrap`}>DID</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Spend</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Calls</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Qual Calls</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Leads</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Sold</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>CPA</th>
                            <th className={`${tableHeaderClass} text-right whitespace-nowrap`}>Cost/Qual Call</th>
                        </tr>
                    </thead>
                    <tbody className="bg-transparent divide-y divide-slate-800">
                        {!rows || rows.length === 0 ? (
                            <tr>
                                <td colSpan={10} className="px-6 py-12 text-center text-slate-400">
                                    <div className="flex flex-col items-center justify-center">
                                        <Activity className="w-8 h-8 text-slate-500 mb-2" />
                                        <p className="text-sm font-medium text-slate-300">No Intelligence Data</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            rows.map((row, idx) => (
                                <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-slate-100">{row.campaign_name}</div>
                                        <div className="text-xs text-slate-400">{row.ad_group_name}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-300">
                                        {row.keyword_text}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {row.did_number ? (
                                            <div className="flex flex-col">
                                                <span className="text-sm font-medium text-slate-200">{row.did_number}</span>
                                                <span className="text-xs text-slate-400">{row.did_label}</span>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-slate-500 italic">None</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-100 font-medium">
                                        {formatCurrency(row.spend_attributed)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-400">
                                        {formatNumber(row.calls_attributed)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-400">
                                        {formatNumber(row.qualified_calls_attributed)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-400">
                                        {formatNumber(row.leads_attributed)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-100 font-medium">
                                        {formatNumber(row.sold_deals_attributed)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-semibold text-brand-blue">
                                        {formatCurrency(row.cpa)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-400">
                                        {formatCurrency(row.cost_per_qualified_call)}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function KeywordIntelligencePage() {
    const searchParams = useSearchParams();
    const { data: user, isLoading: userLoading } = useUser();

    const filters = React.useMemo(() => ({
        dateFrom: searchParams.get('dateFrom') || '',
        dateTo: searchParams.get('dateTo') || ''
    }), [searchParams]);

    const { data: res, isLoading } = useQuery({
        queryKey: ['keyword-intelligence', filters],
        queryFn: () => {
            const p = new URLSearchParams(filters as any);
            return apiClient<KeywordIntelligenceResponseDto>(`/api/admin/keyword-intelligence?${p.toString()}`);
        },
        enabled: hasCapability(user, ['ADMIN', 'OPS'])
    });

    const isAuthorized = hasCapability(user, ['ADMIN', 'OPS']);

    const handleExport = () => {
        if (!res?.data?.rows) return;
        
        const cols = [
            { label: 'Campaign', key: 'campaign_name' },
            { label: 'Ad Group', key: 'ad_group_name' },
            { label: 'Keyword', key: 'keyword_text' },
            { label: 'DID', key: 'did_number' },
            { label: 'Spend', key: 'spend_attributed' },
            { label: 'Calls', key: 'calls_attributed' },
            { label: 'Qual Calls', key: 'qualified_calls_attributed' },
            { label: 'Leads', key: 'leads_attributed' },
            { label: 'Sold', key: 'sold_deals_attributed' },
            { label: 'CPA', key: 'cpa' }
        ];

        exportCsv(res.data.rows, cols, 'Keyword_Intelligence_Report.csv');
    };

    if (userLoading) return null;
    if (!isAuthorized) return <ErrorState message="You do not have permission to view Keyword Intelligence." />;

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
            <EntityHeader 
                title="Keyword Intelligence" 
                subtitle="Granular performance tracking across search queries and DIDs."
            />


            <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-end gap-4 border-b border-slate-800 pb-4">
                <button
                    onClick={handleExport}
                    disabled={isLoading || !res?.data}
                    className="flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-slate-400 bg-transparent border border-slate-700 hover:border-brand-navy hover:text-brand-navy transition-colors rounded-xl"
                >
                    <Download className="w-3.5 h-3.5" />
                    Export Data (CSV)
                </button>
            </div>

            <IntelligenceTable rows={res?.data?.rows} isLoading={isLoading} />
            <div className="h-32" />
        </div>
    );
}
