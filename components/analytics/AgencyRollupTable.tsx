'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function AgencyRollupTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        // Fallback for agency route where agencies endpoint might not exist explicitly
        fetch(`${baseUrl}/agencies?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data?.agencies) return null;

    return (
        <div className="bg-slate-900 rounded-xl border shadow-xl overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-800 font-semibold">Agency Rollup</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-800/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Organization</th><th className="px-4 py-2 text-right">Active Cases</th><th className="px-4 py-2 text-right">Needs Action</th><th className="px-4 py-2 text-right">Stale Cases</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data.agencies.map((a:any) => (
                        <tr key={a.organization_id} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-medium">{a.organization_name || 'System / Direct'}</td>
                            <td className="px-4 py-3 text-right">{a.active_cases}</td>
                            <td className="px-4 py-3 text-right text-amber-300">{a.needs_action_cases}</td>
                            <td className="px-4 py-3 text-right text-rose-600">{a.stale_cases}</td>
                        </tr>
                    ))}
                    {!data.agencies.length && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No agency data found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}