'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencyCohortTable({ scope = 'admin' }: { scope?: 'admin' | 'agency' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(`/api/${scope}/persistency/cohorts${query ? '?' + query : ''}`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-slate-900 border rounded-xl overflow-hidden shadow-xl mb-6">
            <div className="px-4 py-3 border-b bg-slate-800"><h3 className="font-semibold text-slate-100">Persistency Cohorts (By Issue Month)</h3></div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-900 text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Cohort Month</th>
                            <th className="px-4 py-3 font-medium">Issued</th>
                            <th className="px-4 py-3 font-medium">30-Day</th>
                            <th className="px-4 py-3 font-medium">60-Day</th>
                            <th className="px-4 py-3 font-medium">90-Day</th>
                            <th className="px-4 py-3 font-medium">6-Month</th>
                            <th className="px-4 py-3 font-medium">13-Month</th>
                            <th className="px-4 py-3 font-medium">25-Month</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-800/40">
                                <td className="px-4 py-3 font-medium text-slate-100">{new Date(row.cohort_month).toLocaleString('default', { month: 'short', year: 'numeric' })}</td>
                                <td className="px-4 py-3">{row.issued_count}</td>
                                <td className="px-4 py-3">{row.perc_30d ? `${row.perc_30d}%` : '-'} <span className="text-xs text-slate-400">({row.retained_30d}/{row.eligible_30d})</span></td>
                                <td className="px-4 py-3">{row.perc_60d ? `${row.perc_60d}%` : '-'} <span className="text-xs text-slate-400">({row.retained_60d}/{row.eligible_60d})</span></td>
                                <td className="px-4 py-3">{row.perc_90d ? `${row.perc_90d}%` : '-'} <span className="text-xs text-slate-400">({row.retained_90d}/{row.eligible_90d})</span></td>
                                <td className="px-4 py-3">{row.perc_6m ? `${row.perc_6m}%` : '-'} <span className="text-xs text-slate-400">({row.retained_6m}/{row.eligible_6m})</span></td>
                                <td className="px-4 py-3">{row.perc_13m ? `${row.perc_13m}%` : '-'} <span className="text-xs text-slate-400">({row.retained_13m}/{row.eligible_13m})</span></td>
                                <td className="px-4 py-3">{row.perc_25m ? `${row.perc_25m}%` : '-'} <span className="text-xs text-slate-400">({row.retained_25m}/{row.eligible_25m})</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
