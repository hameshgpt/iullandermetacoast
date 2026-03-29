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
        <div className="py-6 max-w-7xl mx-auto space-y-10 fade-in" data-testid="performance-pacing-page">
            <div className="mb-8 border-b-4 border-brand-navy inline-block pb-1">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                    Performance Intelligence
                </h1>
                <p className="text-sm text-slate-500 mt-2 font-medium">Month-to-date velocity projections mathematically mapped against formal agent targets.</p>
            </div>

            {/* Team Extrapolations */}
            <section>
                <div className="flex items-center gap-3 mb-5">
                    <div className="p-2 rounded-lg bg-brand-navy/5">
                        <Users className="w-5 h-5 text-brand-navy" />
                    </div>
                    <h3 className="text-lg font-extrabold text-brand-navy tracking-tight uppercase">Organizational Forecast</h3>
                    <div className="flex-1 h-px bg-slate-200 ml-2" />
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
                    <div className="flex items-center gap-3 mb-5">
                        <div className="p-2 rounded-lg bg-brand-navy/5">
                            <TrendingUp className="w-5 h-5 text-brand-navy" />
                        </div>
                        <h3 className="text-lg font-extrabold text-brand-navy tracking-tight uppercase">Agent Pacing Matrix</h3>
                        <div className="flex-1 h-px bg-slate-200 ml-2" />
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-600">
                                <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="px-5 py-3">Agent</th>
                                        <th className="px-5 py-3 text-right">Goal</th>
                                        <th className="px-5 py-3 text-right">Current Comm</th>
                                        <th className="px-5 py-3 text-right">Current Override</th>
                                        <th className="px-5 py-3 text-right text-brand-navy">Pace %</th>
                                        <th className="px-5 py-3 text-right text-emerald-600">Proximity</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {agentPacing.map((ag: any) => {
                                        const isBehind = ag.pace_percentage < 100;
                                        return (
                                            <tr key={ag.agent_id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-5 py-4 font-semibold text-slate-900">{ag.agent_name}</td>
                                                <td className="px-5 py-4 text-right font-mono text-xs text-slate-400">
                                                    ${(ag.monthly_goal || 0).toLocaleString()}
                                                </td>
                                                <td className="px-5 py-4 text-right font-mono text-xs font-bold text-slate-700">
                                                    ${(ag.current_commission || 0).toLocaleString()}
                                                </td>
                                                <td className="px-5 py-4 text-right font-mono text-xs text-slate-500">
                                                    ${(ag.current_override || 0).toLocaleString()}
                                                </td>
                                                <td className="px-5 py-4 text-right font-mono text-sm font-bold text-brand-navy">
                                                    {ag.pace_percentage > 0 ? ag.pace_percentage.toFixed(0) : 0}%
                                                </td>
                                                <td className="px-5 py-4 text-right flex justify-end items-center gap-2">
                                                    {isBehind ? <TrendingDown className="w-3 h-3 text-rose-500" /> : <TrendingUp className="w-3 h-3 text-emerald-500" />}
                                                    <span className={`font-mono text-xs font-bold ${isBehind ? 'text-rose-600' : 'text-emerald-600'}`}>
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
                    <div className="flex items-center gap-3 mb-5">
                        <div className="p-2 rounded-lg bg-rose-50">
                            <AlertTriangle className="w-5 h-5 text-rose-500" />
                        </div>
                        <h3 className="text-lg font-extrabold text-rose-600 tracking-tight uppercase">At-Risk Interventions</h3>
                        <div className="flex-1 h-px bg-slate-200 ml-2" />
                    </div>

                    <div className="flex flex-col gap-3">
                        {atRisk.map((risk: any, i: number) => (
                            <div key={`${risk.agent_id}-${i}`} className={`p-4 rounded-xl border ${risk.severity === 'CRITICAL' ? 'bg-rose-50 border-rose-100' : 'bg-amber-50 border-amber-100'}`}>
                                <div className="flex items-start gap-3">
                                    <AlertCircle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${risk.severity === 'CRITICAL' ? 'text-rose-500' : 'text-amber-500'}`} />
                                    <div>
                                        <h4 className="font-bold text-sm text-slate-900">{risk.agent_name}</h4>
                                        <p className={`text-xs mt-1 leading-snug font-medium ${risk.severity === 'CRITICAL' ? 'text-rose-600' : 'text-amber-700'}`}>
                                            {risk.reason}
                                        </p>
                                    </div>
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
                <div className="flex items-center gap-3 mb-5">
                    <div className="p-2 rounded-lg bg-brand-neutral/10">
                        <Settings2 className="w-5 h-5 text-slate-700" />
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-800 tracking-tight uppercase">Administrative Goal Alignment</h3>
                    <div className="flex-1 h-px bg-slate-200 ml-2" />
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle text-slate-600 border-collapse">
                            <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                                <tr>
                                    <th className="px-5 py-4 w-1/4">Agent Designation</th>
                                    <th className="px-5 py-4 w-32 border-l border-slate-100 text-right">Active Target</th>
                                    <th className="px-5 py-4 w-48 bg-slate-50/50">Edit Commission Goal</th>
                                    <th className="px-5 py-4 w-40 border-l border-slate-100">Last Updated</th>
                                    <th className="px-5 py-4 w-48 text-right">Controls</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {agentPacing.map((ag: any) => {
                                    const isEditing = editGoals[ag.agent_id] !== undefined;
                                    const draftValue = editGoals[ag.agent_id] ?? ag.monthly_goal;
                                    const isValid = draftValue > 0 && draftValue <= 1000000;
                                    const isUpdating = updateGoalMutation.isPending && updateGoalMutation.variables?.agentId === ag.agent_id;

                                    return (
                                        <tr key={`goal-${ag.agent_id}`} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-5 py-4 font-bold text-slate-900 whitespace-nowrap">
                                                {ag.agent_name}
                                                <span className="block text-[10px] text-slate-400 mt-0.5 tracking-wider uppercase">{ag.agent_id}</span>
                                            </td>
                                            
                                            <td className="px-5 py-4 text-right font-mono text-sm border-l border-slate-50 font-semibold text-slate-400">
                                                ${(ag.monthly_goal || 0).toLocaleString()}
                                            </td>
                                            
                                            <td className="px-5 py-4">
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm font-bold">$</span>
                                                    <input 
                                                        type="text" 
                                                        value={draftValue.toLocaleString()}
                                                        onChange={(e) => handleGoalChange(ag.agent_id, e.target.value)}
                                                        className={`w-full pl-7 pr-3 py-1.5 text-sm font-mono font-bold rounded-md bg-white border outline-none focus:ring-2 focus:ring-brand-navy/20 transition-all ${!isValid && isEditing ? 'border-rose-300 text-rose-600 focus:border-rose-400' : 'border-slate-200 text-brand-navy focus:border-brand-navy'}`}
                                                        placeholder="Enter Goal"
                                                    />
                                                </div>
                                            </td>

                                            <td className="px-5 py-4 border-l border-slate-50">
                                                {ag.goal_updated_at ? (
                                                    <div className="flex flex-col">
                                                        <span className="text-xs font-semibold text-slate-800">{ag.goal_updated_by || 'Unknown Origin'}</span>
                                                        <span className="text-[10px] text-slate-400 font-medium">
                                                            {formatDistanceToNow(new Date(ag.goal_updated_at), { addSuffix: true })}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300 flex items-center gap-1">
                                                        <RotateCcw className="w-3 h-3" /> System Default
                                                    </span>
                                                )}
                                            </td>
                                            
                                            <td className="px-5 py-4 text-right flex justify-end gap-2 items-center h-full">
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
                                                            className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-md text-xs font-bold transition-colors"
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
                                    <tr><td colSpan={5} className="px-5 py-8 text-center text-slate-400 uppercase tracking-widest text-[10px] font-bold">No active agent configurations found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>
        </div>
    );
}
