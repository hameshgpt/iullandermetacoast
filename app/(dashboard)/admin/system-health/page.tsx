'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { AlertCircle, Activity, ShieldCheck } from 'lucide-react';
import { EntityHeader } from '@/components/ui/entity-header';
import { ErrorState } from '@/components/ui/error-state';
import { useUser } from '@/hooks/use-user';

export default function SystemHealthPage() {
    const { data: user } = useUser();

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.dashboards.summary({ userId: user?.id, role: user?.role }),
        queryFn: () => apiClient<any>(`/api/dashboards?dateRange=mtd`),
        enabled: !!user,
    });

    if (isLoading || !user) {
        return (
            <div className="w-full space-y-8 animate-pulse p-6">
                <div className="mb-8">
                    <div className="h-10 w-64 bg-slate-800 rounded mb-4" />
                    <div className="h-5 w-96 bg-slate-800 rounded" />
                </div>
                <div className="h-64 bg-slate-800 rounded-xl" />
            </div>
        );
    }

    if (isError) return <ErrorState message={error?.message || 'Failed to load system health'} />;

    const admin = response?.data?.admin_metrics;

    if (!admin?.anomaly_metrics) {
         return (
             <div className="w-full py-20 flex justify-center text-slate-400 italic">Tracking offline.</div>
         );
    }

    return (
        <div className="w-full fade-in" data-testid="system-health-page">
            <EntityHeader 
                title="System Health & Mechanics" 
                subtitle="Deep-dive operational tracking, margin reconciliations, and compensation engine diagnostics."
            />

            <section className="mt-8">
                <div className="flex items-center gap-3 mb-5">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                        <Activity className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-extrabold text-brand-navy tracking-tight uppercase">Anomaly & Control Operations</h3>
                    <div className="flex-1 h-px bg-slate-800 ml-2" />
                </div>
                
                {/* 1. Queue Health KPIs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-rose-500/20 p-4">
                        <p className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-1">Active Needs Review</p>
                        <p className="text-2xl font-extrabold text-slate-100">{admin.anomaly_metrics.queue_health.active_needs_review.toLocaleString()}</p>
                    </div>
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-emerald-500/20 p-4">
                        <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">Resolved (7 Days)</p>
                        <p className="text-2xl font-extrabold text-slate-100">{admin.anomaly_metrics.queue_health.resolved_last_7_days.toLocaleString()}</p>
                    </div>
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-4">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Oldest Pending</p>
                        <p className="text-sm font-bold text-slate-100 mt-2">
                            {admin.anomaly_metrics.queue_health.oldest_pending_date 
                                ? new Date(admin.anomaly_metrics.queue_health.oldest_pending_date).toLocaleDateString() 
                                : 'None'}
                        </p>
                    </div>
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-4">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Avg Resolution Time</p>
                        <p className="text-2xl font-extrabold text-slate-100">
                            {admin.anomaly_metrics.queue_health.avg_resolution_hours !== null 
                                ? `${admin.anomaly_metrics.queue_health.avg_resolution_hours.toFixed(1)} hrs` 
                                : 'N/A'}
                        </p>
                    </div>
                </div>

                {/* 2. Breakdown and Margin Anomalies */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
                    <div className="lg:col-span-2 bg-slate-900 rounded-2xl shadow-xl border border-slate-800">
                        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 rounded-t-2xl">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Failure Breakdown</h4>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-400">
                                <thead className="text-[10px] text-slate-400 uppercase bg-slate-900 border-b border-slate-800">
                                    <tr>
                                        <th className="px-5 py-3">Reason</th>
                                        <th className="px-5 py-3">Carrier</th>
                                        <th className="px-5 py-3">CRM Product</th>
                                        <th className="px-5 py-3 text-right">Count</th>
                                        <th className="px-5 py-3 text-right">%</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {admin.anomaly_metrics.failure_breakdown.map((row: any, i: number) => (
                                        <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-5 py-3 font-mono text-[10px] text-rose-400 font-bold">{row.reason}</td>
                                            <td className="px-5 py-3 font-semibold text-slate-300">{row.carrier_name}</td>
                                            <td className="px-5 py-3 font-mono text-[10px]">{row.crm_product_type}</td>
                                            <td className="px-5 py-3 text-right font-bold">{row.count}</td>
                                            <td className="px-5 py-3 text-right text-slate-400">{row.pct.toFixed(1)}%</td>
                                        </tr>
                                    ))}
                                    {admin.anomaly_metrics.failure_breakdown.length === 0 && (
                                        <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400 italic">No failures detected.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-5">
                         <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Margin Anomalies</h4>
                         <div className="space-y-3">
                            <div className="flex justify-between items-center p-3 rounded bg-amber-500/10 border border-amber-500/20">
                                <span className="text-xs font-semibold text-slate-300">Zero Gross Comm.</span>
                                <span className="font-mono font-bold text-amber-400">{admin.anomaly_metrics.margin_anomalies.zero_gross}</span>
                            </div>
                            <div className="flex justify-between items-center p-3 rounded bg-amber-500/10 border border-amber-500/20">
                                <span className="text-xs font-semibold text-slate-300">Zero Agent Comm.</span>
                                <span className="font-mono font-bold text-amber-400">{admin.anomaly_metrics.margin_anomalies.zero_agent_comm}</span>
                            </div>
                            <div className="flex justify-between items-center p-3 rounded bg-rose-500/10 border border-rose-500/20">
                                <span className="text-xs font-semibold text-slate-300">Negative Net Spread</span>
                                <span className="font-mono font-bold text-rose-400">{admin.anomaly_metrics.margin_anomalies.negative_spread}</span>
                            </div>
                         </div>
                    </div>
                </div>

                {/* 3. Recent Resolutions */}
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 mb-8">
                     <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 rounded-t-2xl">
                         <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Recent Resolutions</h4>
                     </div>
                     <div className="overflow-x-auto">
                         <table className="w-full text-sm text-left align-middle text-slate-400">
                             <thead className="text-[10px] text-slate-400 uppercase bg-slate-900 border-b border-slate-800">
                                 <tr>
                                     <th className="px-5 py-3">Resolved By</th>
                                     <th className="px-5 py-3">Resolved At</th>
                                     <th className="px-5 py-3">Previous Reason</th>
                                     <th className="px-5 py-3">Carrier</th>
                                     <th className="px-5 py-3">Agent</th>
                                 </tr>
                             </thead>
                             <tbody className="divide-y divide-slate-800">
                                 {admin.anomaly_metrics.recent_resolutions.map((res: any, i: number) => (
                                     <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                                         <td className="px-5 py-3 font-semibold text-brand-navy">{res.resolved_by}</td>
                                         <td className="px-5 py-3 font-mono text-[10px] text-slate-400">{new Date(res.resolved_at).toLocaleString()}</td>
                                         <td className="px-5 py-3 font-mono text-[10px] text-rose-400">{res.previous_reason}</td>
                                         <td className="px-5 py-3 font-semibold">{res.carrier_name}</td>
                                         <td className="px-5 py-3">{res.agent_name}</td>
                                     </tr>
                                 ))}
                                 {admin.anomaly_metrics.recent_resolutions.length === 0 && (
                                     <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400 italic">No recent resolutions.</td></tr>
                                 )}
                             </tbody>
                         </table>
                     </div>
                </div>
            </section>
        </div>
    );
}
