'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function CommissionStatusHistoryTable({ policyCommissionId }: { policyCommissionId?: string }) {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const searchParams = useSearchParams();

    useEffect(() => {
        setLoading(true);
        let url = '';
        if (policyCommissionId) {
            url = `/api/admin/finance/commission-status/${policyCommissionId}/history`;
        } else {
            const query = searchParams.toString();
            url = query ? `/api/admin/finance/commission-status/history?${query}` : '/api/admin/finance/commission-status/history';
        }
        
        fetch(url).then(r => r.json()).then(d => {
            setData(d.data || d || []);
            setLoading(false);
        });
    }, [searchParams, policyCommissionId]);

    if (loading) return <div className="h-64 bg-slate-900 border border-slate-800 rounded-2xl animate-pulse"></div>;

    return (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                        <tr>
                            <th className="px-4 py-3 font-medium">Timestamp</th>
                            <th className="px-4 py-3 font-medium">Operator</th>
                            <th className="px-4 py-3 font-medium">Transition</th>
                            <th className="px-4 py-3 font-medium">Reason</th>
                            <th className="px-4 py-3 font-medium">Amount</th>
                            <th className="px-4 py-3 font-medium">Note</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{new Date(row.created_at).toLocaleString()}</td>
                                <td className="px-4 py-3 text-slate-300">{row.changed_by_email}</td>
                                <td className="px-4 py-3 font-medium">
                                    <span className="text-slate-500">{row.previous_status || 'NONE'}</span> &rarr; 
                                    <span className={`ml-1 px-2 py-0.5 rounded text-xs border ${
                                        row.new_status === 'PAID' ? 'bg-emerald-900/40 text-emerald-400 border-emerald-800' :
                                        row.new_status === 'CHARGEBACK' ? 'bg-rose-900/40 text-rose-400 border-rose-800' :
                                        'bg-amber-900/40 text-amber-300 border-amber-800'
                                    }`}>{row.new_status}</span>
                                </td>
                                <td className="px-4 py-3 text-rose-400 text-xs font-mono">{row.reason_code || '-'}</td>
                                <td className="px-4 py-3 text-slate-300 font-mono">{row.amount_impact ? `$${row.amount_impact}` : '-'}</td>
                                <td className="px-4 py-3 text-slate-400 italic text-xs max-w-xs truncate" title={row.note}>&quot;{row.note}&quot;</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}