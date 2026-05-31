'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function CashVisibilityCards({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(`${baseUrl}/cash?${params}`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl border-emerald-800/50 bg-emerald-900/30/30">
                <div className="text-sm text-emerald-800 font-medium mb-1">Approved Unpaid Exposure</div>
                <div className="text-2xl font-bold text-emerald-900">${data.approved_unpaid_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl border-amber-800/50 bg-amber-900/30/30">
                <div className="text-sm text-amber-800 font-medium mb-1">Partial Unpaid Exposure</div>
                <div className="text-2xl font-bold text-amber-900">${data.partial_unpaid_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl border shadow-xl border-rose-100 bg-rose-50/30">
                <div className="text-sm text-rose-800 font-medium mb-1">Variance / Reconciling</div>
                <div className="text-2xl font-bold text-rose-900">${data.variance_reconciling_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl shadow-xl text-white">
                <div className="text-sm text-slate-300 font-medium mb-1">Recent Disbursements (30d)</div>
                <div className="text-2xl font-bold">${data.recent_disbursement_volume_30d.toLocaleString()}</div>
            </div>
        </div>
    );
}