'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { StatCard } from '@/components/ui/stat-card';
import { Clock, ShieldAlert, Users, TrendingDown, Target, Zap, Activity } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { LoadingPulse } from '@/components/ui/loading-pulse';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';

export default function WorkloadBalancingPage() {
    const { data: response, isLoading } = useQuery({
        queryKey: ['system-workload-sla'],
        queryFn: () => apiClient<any>('/api/admin/workload')
    });

    if (isLoading) {
        return <LoadingPulse rows={4} label="Calculating Workload SLAS..." />;
    }

    if (!response?.data) {
        return (
            <div className="w-full py-16">
                <ErrorState title="SLA Matrix Unavailable" message="Workload and routing boundaries could not be verified." />
            </div>
        );
    }

    const { slas, assignees, recommended_assignee_id } = response.data;
    const recUser = assignees.find((a: any) => a.user_id === recommended_assignee_id);

    const formatSeconds = (seconds: number | null) => {
        if (!seconds) return '--';
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        if (hrs > 24) return `${Math.floor(hrs/24)}d ${hrs%24}h`;
        if (hrs > 0) return `${hrs}h ${mins}m`;
        return `${mins}m`;
    };

    return (
        <div className="p-8 max-w-6xl mx-auto space-y-8 fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <Activity className="w-6 h-6 text-brand-navy" /> Workload & SLA Matrix
                    </h1>
                    <p className="text-sm font-semibold text-slate-500 mt-1 max-w-2xl">
                        Monitor operational bottlenecks, tracking assignment throughputs strictly enforcing response thresholds actively natively.
                    </p>
                </div>

                {recUser && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-4 max-w-sm shadow-sm md:-mb-2">
                        <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                            <Zap className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div>
                            <p className="text-[10px] uppercase font-black tracking-widest text-emerald-600 mb-0.5">Optimal Assignment</p>
                            <p className="text-sm font-bold text-slate-900 leading-tight">Assign next to <span className="text-emerald-800">{recUser.user_name}</span></p>
                        </div>
                    </div>
                )}
            </div>

            {/* SLA GLOBAL METRICS */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard 
                    title="Unassigned Tasks"
                    value={slas.unassigned_tasks.toString()}
                    icon={<Users className="w-5 h-5 text-slate-500" />}
                    description={slas.unassigned_tasks > 0 ? 'ACTION REQUIRED' : ''}
                    trendVariant={slas.unassigned_tasks > 0 ? 'down' : 'neutral'}
                    accentColor={slas.unassigned_tasks > 0 ? 'primary' : 'neutral'}
                />
                <StatCard 
                    title="Open > 24 Hours"
                    value={slas.open_older_than_24h.toString()}
                    icon={<Clock className="w-5 h-5 text-slate-500" />}
                    description={slas.open_older_than_24h > 5 ? 'STALE LIMIT REACHED' : ''}
                    trendVariant={slas.open_older_than_24h > 5 ? 'down' : 'neutral'}
                />
                <StatCard 
                    title="Overdue Tasks"
                    value={slas.overdue_tasks.toString()}
                    icon={<Target className="w-5 h-5 text-slate-500" />}
                    description="PAST DUE HORIZON"
                    trendVariant={slas.overdue_tasks === 0 ? 'up' : 'down'}
                    accentColor={slas.overdue_tasks > 0 ? 'neutral' : 'success'}
                />
                <StatCard 
                    title="Avg Resolve Time"
                    value={formatSeconds(slas.avg_close_time_seconds)}
                    icon={<TrendingDown className="w-5 h-5 text-slate-500" />}
                    description="LIFECYCLE DURATION"
                    trendVariant="neutral"
                />
            </div>

            {/* ASSIGNEE WORKLOAD TABLE */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row items-center justify-between gap-4">
                    <h2 className="text-sm font-black uppercase tracking-widest text-slate-800">Assignee Throughput</h2>
                    
                    {slas.needs_review_older_than_48h > 0 && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2">
                            <ShieldAlert className="w-3.5 h-3.5" /> 
                            {slas.needs_review_older_than_48h} NEEDS_REVIEW Items &gt; 48H Stale
                        </div>
                    )}
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left align-middle text-slate-600 border-collapse">
                        <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                            <tr>
                                <th className="px-6 py-4 font-black">Operator</th>
                                <th className="px-6 py-4 font-black text-center border-l border-slate-100">Open</th>
                                <th className="px-6 py-4 font-black text-center">In Progress</th>
                                <th className="px-6 py-4 font-black text-center text-rose-500">Overdue</th>
                                <th className="px-6 py-4 font-black text-center border-l border-slate-100">Comp. NEEDS_REVIEW</th>
                                <th className="px-6 py-4 font-black text-center border-l border-slate-100">Closed (7d)</th>
                                <th className="px-6 py-4 font-black border-l border-slate-100 text-right">Avg Close Time</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {assignees.map((a: any) => (
                                <tr key={a.user_id} className={`hover:bg-slate-50 transition-colors ${a.user_id === recommended_assignee_id ? 'bg-emerald-50/30' : ''}`}>
                                    <td className="px-6 py-5 font-bold text-slate-900 border-r border-transparent group-hover:border-slate-100">
                                        <div className="flex items-center gap-2">
                                            <Link href={`/admin/tasks?assignee=${a.user_id}`} className="hover:text-brand-accent transition-colors underline decoration-brand-navy/30 underline-offset-4 decoration-dashed flex items-center gap-1">
                                                {a.user_name}
                                            </Link>
                                            {a.user_id === recommended_assignee_id && <span className="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0.5 rounded font-black tracking-widest uppercase">Select</span>}
                                        </div>
                                    </td>
                                    
                                    <td className="px-6 py-5 text-center border-l border-slate-50 font-mono font-bold text-slate-700">
                                        {a.open_tasks}
                                    </td>
                                    <td className="px-6 py-5 text-center font-mono font-bold text-amber-600">
                                        {a.in_progress_tasks}
                                    </td>
                                    <td className="px-6 py-5 text-center font-mono font-black text-rose-600">
                                        {a.overdue_tasks > 0 ? a.overdue_tasks : '-'}
                                    </td>
                                    
                                    <td className="px-6 py-5 text-center border-l border-slate-50">
                                        {a.active_needs_review_owned > 0 ? (
                                            <span className="bg-rose-100 text-rose-800 text-[10px] font-black uppercase px-2 py-0.5 justify-center rounded-full border border-rose-200 inline-flex">
                                                {a.active_needs_review_owned} Active
                                            </span>
                                        ) : (
                                            <span className="text-slate-300">-</span>
                                        )}
                                    </td>
                                    
                                    <td className="px-6 py-5 text-center border-l border-slate-50 font-mono font-bold text-emerald-600">
                                        {a.completed_last_7d}
                                    </td>
                                    
                                    <td className="px-6 py-5 text-right border-l border-slate-50 border-r border-transparent font-mono font-bold text-slate-700">
                                        {formatSeconds(a.avg_close_time_seconds)}
                                    </td>
                                </tr>
                            ))}
                            {assignees.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                                        <EmptyState title="No Eligible Personnel" description="Assignees not detected mapping to Workload bounds." />
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
