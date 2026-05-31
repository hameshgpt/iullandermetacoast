'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function PipelineForecastTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/pipeline?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-slate-900 rounded-xl border shadow-xl overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-800 font-semibold">Pipeline Forecast</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-800/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Status Bucket</th><th className="px-4 py-2 text-right">Case Count</th><th className="px-4 py-2 text-right">Total Expected Premium</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.buckets?.map((b:any, i:number) => (
                        <tr key={i} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-medium">{b.status_bucket}</td>
                            <td className="px-4 py-3 text-right">{b.count}</td>
                            <td className="px-4 py-3 text-right font-medium">${parseFloat(b.total_premium || '0').toLocaleString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}