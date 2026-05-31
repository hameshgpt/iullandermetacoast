'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencySummaryCards({ scope = 'admin' }: { scope?: 'admin' | 'agency' | 'agent' }) {
    const [data, setData] = useState<any>(null);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(`/api/${scope}/persistency/summary${query ? '?' + query : ''}`).then(r => r.json()).then(d => setData(d.data));
    }, [searchParams, scope]);

    if (!data) return <div className="h-24 bg-slate-800 border rounded-xl animate-pulse"></div>;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-slate-900 p-4 rounded-xl border shadow-xl">
                <div className="text-sm text-slate-500 font-medium">Total Issued</div>
                <div className="text-2xl font-bold text-slate-100">{data.total_policies || 0}</div>
            </div>
            <div className="bg-slate-900 p-4 rounded-xl border shadow-xl">
                <div className="text-sm text-emerald-400 font-medium">Active In-Force</div>
                <div className="text-2xl font-bold text-emerald-400">{data.active_in_force || 0}</div>
            </div>
            <div className="bg-slate-900 p-4 rounded-xl border shadow-xl">
                <div className="text-sm text-rose-600 font-medium">Early Lapses (&lt; 90 Days)</div>
                <div className="text-2xl font-bold text-rose-700">{data.early_lapse || 0}</div>
            </div>
            <div className="bg-slate-900 p-4 rounded-xl border shadow-xl">
                <div className="text-sm text-amber-300 font-medium">Total Lost</div>
                <div className="text-2xl font-bold text-amber-300">{data.total_lost || 0}</div>
            </div>
        </div>
    );
}
