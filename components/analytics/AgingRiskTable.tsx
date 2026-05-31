'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function AgingRiskTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/risk?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-slate-900 rounded-xl border shadow-xl overflow-hidden mb-6">
            <div className="p-4 border-b bg-rose-50/50 font-semibold text-rose-900 flex justify-between">
                <span>Top Risk / Aging Cases</span>
                <span className="text-sm font-normal text-rose-600 border border-rose-200 bg-slate-900 px-2 py-0.5 rounded-full">
                    Aged Reqs: {data?.aggregate_counts?.aged_requirement} | Overdue Tasks: {data?.aggregate_counts?.overdue_task} | Severe Stale: {data?.aggregate_counts?.severe_stale}
                </span>
            </div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-800 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Case Info</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Last Update</th><th className="px-4 py-2">Deterministic Risk Reason</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.cases?.map((c:any) => (
                        <tr key={c.id} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3">
                                <div className="font-medium">{c.client_first_name} {c.client_last_name}</div>
                                <div className="text-xs text-slate-500">Agent: {c.agent_first_name} {c.agent_last_name}</div>
                            </td>
                            <td className="px-4 py-3"><Badge variant="neutral">{c.carrier_status_normalized}</Badge></td>
                            <td className="px-4 py-3">{new Date(c.last_carrier_update_at).toLocaleDateString()}</td>
                            <td className="px-4 py-3 font-medium text-rose-600">{c.primary_risk_reason}</td>
                        </tr>
                    ))}
                    {!data?.cases?.length && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No risky cases found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}