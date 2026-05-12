'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, AlertTriangle, Clock, ServerCrash } from 'lucide-react';
import Link from 'next/link';

export function ObservabilityWidget() {
    const { data, isLoading, error } = useQuery({
        queryKey: ['admin-observability'],
        queryFn: async () => {
            const res = await fetch('/api/admin/observability');
            const json = await res.json();
            if (!json.ok) throw new Error(json.error?.message);
            return json.data;
        },
        refetchInterval: 60000 // refresh every minute
    });

    if (isLoading) {
        return <div className="h-32 bg-slate-100 animate-pulse rounded-xl" />;
    }

    if (error) {
        return null; // hide on error for dashboard
    }

    const { diagnostics_issues, queue, rollbacks_24h } = data || {};
    const hasIssues = diagnostics_issues > 0 || rollbacks_24h > 0 || queue?.older_than_48h > 0;

    return (
        <div className={`p-5 rounded-xl border ${hasIssues ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Activity className={`w-5 h-5 ${hasIssues ? 'text-amber-500' : 'text-slate-400'}`} />
                    <h3 className="font-semibold text-slate-800">Proactive Observability</h3>
                </div>
                <Link href="/admin/diagnostics" className="text-xs font-medium text-brand-navy hover:underline">
                    View Diagnostics &rarr;
                </Link>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
                <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <AlertTriangle className="w-3 h-3" /> Data Health
                    </span>
                    <span className={`text-2xl font-normal tracking-tight ${diagnostics_issues > 0 ? 'text-rose-600 font-medium' : 'text-slate-700'}`}>
                        {diagnostics_issues}
                    </span>
                    <span className="text-[11px] text-slate-400">active schema issues</span>
                </div>
                
                <div className="flex flex-col border-l border-slate-200/50 pl-4">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <Clock className="w-3 h-3" /> Queue Aging
                    </span>
                    <span className={`text-2xl font-normal tracking-tight ${queue?.older_than_48h > 0 ? 'text-amber-600 font-medium' : 'text-slate-700'}`}>
                        {queue?.older_than_48h}
                    </span>
                    <span className="text-[11px] text-slate-400">items older than 48h</span>
                </div>

                <div className="flex flex-col border-l border-slate-200/50 pl-4">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <ServerCrash className="w-3 h-3" /> Legacy Rollbacks
                    </span>
                    <span className={`text-2xl font-normal tracking-tight ${rollbacks_24h > 0 ? 'text-rose-600 font-medium' : 'text-slate-700'}`}>
                        {rollbacks_24h}
                    </span>
                    <span className="text-[11px] text-slate-400">in last 24 hours</span>
                </div>
            </div>
        </div>
    );
}
