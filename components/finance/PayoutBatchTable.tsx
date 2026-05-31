'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function PayoutBatchTable() {
    const [batches, setBatches] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        fetch('/api/admin/finance/payout-batches')
            .then(res => res.json())
            .then(data => {
                if (data.ok) setBatches(data.data.batches);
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
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Items</th>
                        <th className="px-4 py-3 text-right">Expected</th>
                        <th className="px-4 py-3 text-right">Paid</th>
                        <th className="px-4 py-3 text-right">Created</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 cursor-pointer">
                    {batches.map(b => (
                        <tr key={b.id} className="hover:bg-slate-800/40 transition-colors" onClick={() => router.push(`/admin/finance/payout-batches/${b.id}`)}>
                            <td className="px-4 py-3 font-medium text-slate-200">{b.title}</td>
                            <td className="px-4 py-3 text-slate-300">{b.batch_type}</td>
                            <td className="px-4 py-3"><Badge>{b.status}</Badge></td>
                            <td className="px-4 py-3 text-slate-300">{b.item_count}</td>
                            <td className="px-4 py-3 text-right font-mono text-slate-200">${parseFloat(b.total_expected_amount || '0').toLocaleString()}</td>
                            <td className="px-4 py-3 text-right font-mono text-emerald-400">${parseFloat(b.total_paid_amount || '0').toLocaleString()}</td>
                            <td className="px-4 py-3 text-right text-slate-500">{new Date(b.created_at).toLocaleDateString()}</td>
                        </tr>
                    ))}
                    {batches.length === 0 && (
                        <tr><td colSpan={7} className="p-8 text-center text-slate-500">No payout batches found</td></tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
