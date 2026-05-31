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
        return <div className="h-32 bg-slate-800 animate-pulse rounded-xl" />;
    }

    if (error) {
        return null; // hide on error for dashboard
    }

    const { diagnostics_issues, queue, rollbacks_24h } = data || {};
    const hasIssues = diagnostics_issues > 0 || rollbacks_24h > 0 || queue?.older_than_48h > 0;

    return (
        <div className={`p-5 rounded-xl border ${hasIssues ? 'border-amber-800 bg-amber-950/30' : 'border-slate-800 bg-slate-900'}`}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Activity className={`w-5 h-5 ${hasIssues ? 'text-amber-300' : 'text-slate-500'}`} />
                    <h3 className="font-semibold text-slate-200">Proactive Observability</h3>
                </div>
                <Link href="/admin/diagnostics" className="text-xs font-medium text-brand-blue hover:underline">
                    View Diagnostics &rarr;
                </Link>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
                <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <AlertTriangle className="w-3 h-3" /> Data Health
                    </span>
                    <span className={`text-2xl font-normal tracking-tight ${diagnostics_issues > 0 ? 'text-rose-400 font-medium' : 'text-slate-200'}`}>
                        {diagnostics_issues}
                    </span>
                    <span className="text-[11px] text-slate-500">active schema issues</span>
                </div>
                
                <div className="flex flex-col border-l border-slate-800 pl-4">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <Clock className="w-3 h-3" /> Queue Aging
                    </span>
                    <span className={`text-2xl font-normal tracking-tight ${queue?.older_than_48h > 0 ? 'text-amber-300 font-medium' : 'text-slate-200'}`}>
                        {queue?.older_than_48h}
                    </span>
                    <span className="text-[11px] text-slate-500">items older than 48h</span>
                </div>

                <div className="flex flex-col border-l border-slate-800 pl-4">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <ServerCrash className="w-3 h-3" /> Legacy Rollbacks
                    </span>
                    <span className={`text-2xl font-normal tracking-tight ${rollbacks_24h > 0 ? 'text-rose-400 font-medium' : 'text-slate-200'}`}>
                        {rollbacks_24h}
                    </span>
                    <span className="text-[11px] text-slate-500">in last 24 hours</span>
                </div>
            </div>
        </div>
    );
}
