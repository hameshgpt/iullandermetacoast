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
        <div className="border rounded-xl bg-white overflow-hidden">
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b text-slate-500 font-medium">
                    <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Payee</th>
                        <th className="px-4 py-3 text-right">Variance</th>
                        <th className="px-4 py-3">Note</th>
                    </tr>
                </thead>
                <tbody className="divide-y cursor-pointer">
                    {entries.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 whitespace-nowrap">{new Date(r.created_at).toLocaleDateString()}</td>
                            <td className="px-4 py-3 font-medium">{r.reconciliation_type}</td>
                            <td className="px-4 py-3">
                                <Badge variant={r.status === 'OPEN' ? 'issue' : 'neutral'}>{r.status}</Badge>
                            </td>
                            <td className="px-4 py-3">{r.payee_name || 'N/A'}</td>
                            <td className="px-4 py-3 text-right font-medium text-rose-600">
                                {r.variance_amount ? `$${parseFloat(r.variance_amount).toLocaleString()}` : '-'}
                            </td>
                            <td className="px-4 py-3 max-w-[200px] truncate" title={r.note}>{r.note}</td>
                        </tr>
                    ))}
                    {entries.length === 0 && (
                        <tr><td colSpan={6} className="p-8 text-center text-slate-500">No reconciliation entries found</td></tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
