'use client';

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function ReconciliationTable() {
    const [entries, setEntries] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/admin/finance/reconciliation')
            .then(res => res.json())
            .then(data => {
                if (data.ok) setEntries(data.data.entries);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    if (loading) return <div className="p-8 flex justify-center"><Loader2 className="animate-spin w-6 h-6 text-slate-400" /></div>;

    return (
        <div className="border border-slate-800 rounded-2xl bg-slate-900 overflow-hidden shadow-2xl">
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium">
                    <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Payee</th>
                        <th className="px-4 py-3 text-right">Variance</th>
                        <th className="px-4 py-3">Note</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 cursor-pointer">
                    {entries.map(r => (
                        <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap text-slate-300">{new Date(r.created_at).toLocaleDateString()}</td>
                            <td className="px-4 py-3 font-medium text-slate-200">{r.reconciliation_type}</td>
                            <td className="px-4 py-3">
                                <Badge variant={r.status === 'OPEN' ? 'issue' : 'neutral'}>{r.status}</Badge>
                            </td>
                            <td className="px-4 py-3 text-slate-300">{r.payee_name || 'N/A'}</td>
                            <td className="px-4 py-3 text-right font-medium font-mono text-rose-400">
                                {r.variance_amount ? `$${parseFloat(r.variance_amount).toLocaleString()}` : '-'}
                            </td>
                            <td className="px-4 py-3 max-w-[200px] truncate text-slate-400" title={r.note}>{r.note}</td>
                        </tr>
                    ))}
                    {entries.length === 0 && (
                        <tr>
                            <td colSpan={6} className="p-12 text-center">
                                <div className="flex flex-col items-center gap-2">
                                    <div className="w-12 h-12 rounded-full bg-emerald-900/30 flex items-center justify-center mb-1">
                                        <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                    </div>
                                    <p className="text-base font-semibold text-slate-200">No unresolved reconciliation items</p>
                                    <p className="text-sm text-slate-500 max-w-md">All recorded payroll disbursements are fully allocated. No cash variances require review.</p>
                                </div>
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
