'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useUser } from '@/hooks/use-user';
import { StatCard } from '@/components/ui/stat-card';
import { Target, AlertTriangle, TrendingUp, TrendingDown, Users, AlertCircle, Settings2, Save, RotateCcw, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { LoadingPulse } from '@/components/ui/loading-pulse';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';

export default function PerformancePacingPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const queryClient = useQueryClient();
    
    const [editGoals, setEditGoals] = useState<Record<string, number>>({});

    const { data: response, isLoading, isError } = useQuery({
        queryKey: ['performance-pacing', 'mtd'],
        queryFn: () => apiClient<any>('/api/admin/performance-intelligence?dateRange=mtd'),
        enabled: !!user && ['ADMIN', 'OPS', 'MANAGER'].includes(user.role)
    });

    const updateGoalMutation = useMutation({
        mutationFn: async ({ agentId, goal }: { agentId: string, goal: number }) => {
            return apiClient<any>('/api/admin/performance-intelligence/goals', {
                method: 'PATCH',
                body: JSON.stringify({ agentId, monthly_commission_goal: goal })
            });
        },
        onSuccess: (res, variables) => {
            // Natively re-computes pacing mathematically via cache invalidation hooks without redundant reloading
            queryClient.invalidateQueries({ queryKey: ['performance-pacing'] });
            setEditGoals(prev => {
                const updated = { ...prev };
                delete updated[variables.agentId];
                return updated;
            });
        }
    });

    const handleGoalChange = (agentId: string, value: string) => {
        const num = parseInt(value.replace(/,/g, ''), 10);
        if (!isNaN(num)) {
            setEditGoals(prev => ({ ...prev, [agentId]: num }));
        } else if (value === '') {
            setEditGoals(prev => ({ ...prev, [agentId]: 0 }));
        }
    };

    const submitGoal = (agentId: string) => {
        const goal = editGoals[agentId];
        if (goal > 0 && goal <= 1000000) {
            updateGoalMutation.mutate({ agentId, goal });
        }
    };

    if (isUserLoading || isLoading) {
        return <LoadingPulse rows={4} label="Calculating Performance Intelligence Algorithms..." />;
    }

    if (isError || !user || !response?.data) {
        return (
            <div className="w-full py-16">
                <ErrorState title="Pacing Model Unavailable" message="Failed to load pacing model calculations." />
            </div>
        );
    }

    const { teamStats, agentPacing, atRisk } = response.data;

    return (
        <div className="pt-6 pb-12 max-w-7xl mx-auto space-y-6 fade-in" data-testid="performance-pacing-page">
            <PageHeader
                title="Performance Intelligence"
                description="Month-to-date velocity projections mathematically mapped against formal agent targets."
            />

            {/* Team Extrapolations */}
            <section>
                <div className="flex items-center gap-3 mb-5">
                    <div className="p-2 rounded-lg bg-brand-navy/5">
                        <Users className="w-5 h-5 text-brand-navy" />
                    </div>
                    <h3 className="text-lg font-extrabold text-brand-navy tracking-tight uppercase">Organizational Forecast</h3>
                    <div className="flex-1 h-px bg-slate-800 ml-2" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="MTD Commission" 
                            value={`$${(teamStats.current_month_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<TrendingUp />} 
                            accentColor="primary"
                        />
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Forecasted Comm." 
                            value={`$${(teamStats.projected_month_end_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<Target />} 
                            accentColor="success"
                        />
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="MTD Override" 
                            value={`$${(teamStats.current_month_override || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<TrendingUp />} 
                            accentColor="secondary"
                        />
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Forecasted Override" 
                            value={`$${(teamStats.projected_month_end_override || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<Target />} 
                            accentColor="success"
                        />
                    </div>
                </div>
            </section>

            {/* Matrix & Interventions */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                
                {/* Agent Matrix */}
                <section className="xl:col-span-2">
                    <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-3">
                            <h3 className="text-sm font-black text-brand-navy tracking-widest uppercase">Agent Pacing Matrix</h3>
                        </div>
                    </div>

                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-300">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                                    <tr>
                                        <th className="px-6 py-4">Agent</th>
                                        <th className="px-6 py-4 text-right">Goal</th>
                                        <th className="px-6 py-4 text-right">Current Comm</th>
                                        <th className="px-6 py-4 text-right">Current Override</th>
                                        <th className="px-6 py-4 text-right text-brand-navy">Pace %</th>
                                        <th className="px-6 py-4 text-right text-emerald-400">Proximity</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {agentPacing.map((ag: any) => {
                                        const isBehind = ag.pace_percentage < 100;
                                        return (
                                            <tr key={ag.agent_id} className="hover:bg-slate-800/40 transition-colors">
                                                <td className="px-6 py-4 font-bold text-slate-100">{ag.agent_name}</td>
                                                <td className="px-6 py-4 text-right font-mono text-xs font-semibold text-slate-400">
                                                    ${(ag.monthly_goal || 0).toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-right font-mono text-xs font-bold text-slate-100 border-l border-slate-800">
                                                    ${(ag.current_commission || 0).toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-right font-mono text-xs font-semibold text-brand-navy bg-slate-800/50">
                                                    ${(ag.current_override || 0).toLocaleString()}
                                                </td>
                                                <td className="px-6 py-4 text-right font-mono text-sm font-black text-brand-navy border-l border-slate-800">
                                                    {ag.pace_percentage > 0 ? ag.pace_percentage.toFixed(0) : 0}%
                                                </td>
                                                <td className="px-6 py-4 text-right flex justify-end items-center gap-2">
                                                    {isBehind ? <TrendingDown className="w-3 h-3 text-rose-400" /> : <TrendingUp className="w-3 h-3 text-emerald-400" />}
                                                    <span className={`font-mono text-xs font-bold ${isBehind ? 'text-rose-400' : 'text-emerald-400'}`}>
                                                        ${(ag.projected_finish || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                                    </span>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                    {agentPacing.length === 0 && (
                                        <tr><td colSpan={6} className="px-5 py-8"><EmptyState title="No Producers" description="No active agents producing this cycle." /></td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                {/* At-Risk Interventions */}
                <section className="xl:col-span-1">
                    <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-3">
                            <h3 className="text-sm font-black text-rose-400 tracking-widest uppercase">At-Risk Interventions</h3>
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        {atRisk.map((risk: any, i: number) => (
                            <div key={`${risk.agent_id}-${i}`} className={`p-4 rounded-lg bg-slate-900 border border-slate-800 shadow-xl ${risk.severity === 'CRITICAL' ? 'border-l-4 border-l-rose-500' : 'border-l-4 border-l-amber-500'}`}>
                                <div className="flex flex-col">
                                    <div className="flex justify-between items-start mb-1">
                                        <h4 className="font-bold text-sm text-slate-100">{risk.agent_name}</h4>
                                        <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded ${risk.severity === 'CRITICAL' ? 'bg-rose-500/10 text-rose-400' : 'bg-amber-500/10 text-amber-400'}`}>{risk.severity}</span>
                                    </div>
                                    <p className="text-xs font-medium text-slate-400 leading-relaxed">
                                        {risk.reason}
                                    </p>
                                </div>
                            </div>
                        ))}

                        {atRisk.length === 0 && (
                            <div className="py-8">
                                <EmptyState title="Nominal" description="All producers tracking nominally." />
                            </div>
                        )}
                    </div>
                </section>
            </div>

            {/* Goal Management Administration Table */}
            <section className="pt-8 w-full block">
                <div className="flex items-center justify-between mb-5 px-1">
                    <div className="flex items-center gap-3">
                        <h3 className="text-sm font-black text-slate-200 tracking-widest uppercase">Administrative Goal Alignment</h3>
                    </div>
                </div>

                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle text-slate-300 border-collapse">
                            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                                <tr>
                                    <th className="px-6 py-4 w-1/4">Agent Designation</th>
                                    <th className="px-6 py-4 w-32 border-l border-slate-700 text-right">Active Target</th>
                                    <th className="px-6 py-4 w-48 border-l border-slate-700">Edit Commission Goal</th>
                                    <th className="px-6 py-4 w-40 border-l border-slate-700">Last Updated</th>
                                    <th className="px-6 py-4 w-48 text-right">Controls</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {agentPacing.map((ag: any) => {
                                    const isEditing = editGoals[ag.agent_id] !== undefined;
                                    const draftValue = editGoals[ag.agent_id] ?? ag.monthly_goal;
                                    const isValid = draftValue > 0 && draftValue <= 1000000;
                                    const isUpdating = updateGoalMutation.isPending && updateGoalMutation.variables?.agentId === ag.agent_id;

                                    return (
                                        <tr key={`goal-${ag.agent_id}`} className="hover:bg-slate-800/40 transition-colors">
                                            <td className="px-6 py-4 font-bold text-slate-100 whitespace-nowrap">
                                                {ag.agent_name}
                                                <span className="block text-[10px] text-slate-400 mt-0.5 tracking-wider uppercase">{ag.agent_id}</span>
                                            </td>
                                            
                                            <td className="px-6 py-4 text-right font-mono text-sm border-l border-slate-800 font-semibold text-slate-400">
                                                ${(ag.monthly_goal || 0).toLocaleString()}
                                            </td>
                                            
                                            <td className="px-6 py-4">
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-xs">$</span>
                                                    <input 
                                                        type="text" 
                                                        value={draftValue === 0 ? '' : draftValue.toLocaleString()}
                                                        onChange={(e) => handleGoalChange(ag.agent_id, e.target.value)}
                                                        className={`w-full pl-6 pr-3 py-1.5 text-sm font-mono font-bold rounded-md bg-slate-800 border outline-none focus:ring-2 focus:ring-brand-navy focus:border-brand-navy shadow-xl transition-all ${!isValid && isEditing ? 'border-rose-500 text-rose-400 focus:border-rose-400 ring-rose-500/20' : 'border-slate-700 text-slate-200'}`}
                                                        placeholder="Enter Goal"
                                                    />
                                                </div>
                                            </td>

                                            <td className="px-6 py-4 border-l border-slate-800">
                                                {ag.goal_updated_at ? (
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-semibold text-slate-200">{ag.goal_updated_by || 'Unknown Origin'}</span>
                                                        <span className="text-[10px] text-slate-400 font-medium">
                                                            {formatDistanceToNow(new Date(ag.goal_updated_at), { addSuffix: true })}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                                                        <RotateCcw className="w-3 h-3" /> System Default
                                                    </span>
                                                )}
                                            </td>
                                            
                                            <td className="px-6 py-4 text-right flex justify-end gap-2 items-center h-full">
                                                {isEditing && (
                                                    <>
                                                        <button 
                                                            disabled={!isValid || isUpdating}
                                                            onClick={() => submitGoal(ag.agent_id)}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-brand-navy hover:bg-slate-800 disabled:opacity-50 text-white rounded-md text-xs font-bold transition-colors"
                                                        >
                                                            {isUpdating ? <Loader2 className="w-3 h-3 animate-spin"/> : <Save className="w-3 h-3" />} Save
                                                        </button>
                                                        <button 
                                                            onClick={() => {
                                                                setEditGoals(prev => {
                                                                    const updated = { ...prev };
                                                                    delete updated[ag.agent_id];
                                                                    return updated;
                                                                });
                                                            }}
                                                            disabled={isUpdating}
                                                            className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-md text-xs font-bold transition-colors"
                                                        >
                                                            Discard
                                                        </button>
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                                    {agentPacing.length === 0 && (
                                    <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-400 uppercase tracking-widest text-[10px] font-bold">No active agent configurations found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>
        </div>
    );
}
