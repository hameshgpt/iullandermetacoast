'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function ExecutiveOverviewCards({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/overview?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl">
                <div className="text-sm text-slate-500 font-medium mb-1">Active Pipeline</div>
                <div className="text-3xl font-bold">{data.active_pipeline_count}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl">
                <div className="text-sm text-slate-500 font-medium mb-1">In Underwriting</div>
                <div className="text-3xl font-bold">{data.underwriting_count}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl">
                <div className="text-sm text-slate-500 font-medium mb-1">Action Required</div>
                <div className="text-3xl font-bold text-amber-300">{data.action_required_count}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl">
                <div className="text-sm text-slate-500 font-medium mb-1">Stale (&gt;14d)</div>
                <div className="text-3xl font-bold text-rose-600">{data.stale_case_count}</div>
            </div>
        </div>
    );
}