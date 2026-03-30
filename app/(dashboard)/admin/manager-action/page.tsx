'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useUser } from '@/hooks/use-user';
import { AssignTaskDialog } from '@/components/ui/assign-task-dialog';
import { StatCard } from '@/components/ui/stat-card';
import { BulkActionBar } from '@/components/ui/bulk-action-bar';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingPulse } from '@/components/ui/loading-pulse';
import { PageHeader } from '@/components/ui/page-header';
import { TriangleAlert, TrendingUp, TrendingDown, Users, CheckCircle2, Search, ArrowRight, ShieldAlert, BadgeDollarSign } from 'lucide-react';

export default function ManagerActionPage() {
    const { data: user, isLoading: isUserLoading } = useUser();
    const searchParams = useSearchParams();
    const targetUserId = searchParams?.get('target_user');
    
    // Delegation state
    const [assignTarget, setAssignTarget] = useState<{ id: string, name: string, signal: string } | null>(null);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isAssigningBulk, setIsAssigningBulk] = useState(false);

    // Extending the pacing API inherently captures the entire Manager Action intelligence without duplicating queries.
    const { data: response, isLoading, isError } = useQuery({
        queryKey: ['manager-action', 'mtd'],
        queryFn: () => apiClient<any>('/api/admin/performance-intelligence?dateRange=mtd'),
        enabled: !!user && ['ADMIN', 'OPS', 'MANAGER'].includes(user.role)
    });

    if (isUserLoading || isLoading) {
        return <LoadingPulse rows={4} label="Calculating Manager Intelligence Matrix..." />;
    }

    if (isError || !user || !response?.data) {
        return (
            <div className="w-full py-16">
                <ErrorState title="System Intelligence Unavailable" message="Failed to load the Manager Action intelligence matrix. Please refresh." />
            </div>
        );
    }

    const { teamStats, agentPacing } = response.data;
    const actionableAgents = agentPacing.filter((ag: any) => ['CRITICAL_UNDER', 'WEAK_MARGIN', 'BEHIND_PACE'].includes(ag.active_signal));

    const renderActionRoute = (signal: string, agentId: string) => {
        switch (signal) {
            case 'COMP_REVIEW':
                return (
                    <Link href={`/admin/compensation`} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-amber-400 text-amber-700 hover:text-amber-800 text-xs font-bold rounded-md shadow-sm transition-colors uppercase tracking-wider">
                        Resolve Queues <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                );
            case 'CRITICAL_UNDER':
                return (
                    <Link href={`/admin/users?highlight=${agentId}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-md shadow-sm transition-colors uppercase tracking-wider">
                        Investigate Agent <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                );
            case 'WEAK_MARGIN':
                return (
                    <Link href={`/admin/revenue-intelligence`} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-orange-400 text-orange-700 text-xs font-bold rounded-md shadow-sm transition-colors uppercase tracking-wider">
                        Check Revenue <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                );
            case 'STRONG_PERFORMER':
                return (
                    <Link href={`/admin/leaderboard`} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-emerald-400 text-emerald-700 text-xs font-bold rounded-md shadow-sm transition-colors uppercase tracking-wider">
                        View Lead Board <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                );
            case 'BEHIND_PACE':
            default:
                return (
                    <Link href={`/admin/users?highlight=${agentId}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-brand-navy hover:text-brand-navy text-slate-600 text-xs font-bold rounded-md shadow-sm transition-colors uppercase tracking-wider">
                        Investigate Agent <Search className="w-3.5 h-3.5" />
                    </Link>
                );
        }
    };

    const renderSecondaryAction = (signal: string, ag: any) => {
        if (signal === 'CRITICAL_UNDER' || signal === 'WEAK_MARGIN' || signal === 'BEHIND_PACE') {
            return (
                <button 
                    onClick={() => setAssignTarget({ id: ag.agent_id, name: ag.agent_name, signal: ag.active_signal })} 
                    className="ml-3 inline-flex items-center px-3 py-1.5 border border-dashed border-slate-300 hover:border-brand-navy text-[10px] font-bold text-slate-500 hover:text-brand-navy bg-slate-50 hover:bg-white rounded-md transition-colors uppercase tracking-wider"
                >
                    Assign Task
                </button>
            );
        }
        return null;
    };

    return (
        <div className="pt-6 pb-12 max-w-7xl mx-auto space-y-6 fade-in" data-testid="manager-action-page">
            <PageHeader
                title="Manager Action Layer"
                description="Deterministic operational directives compiled from Pacing and Anomaly layers."
            />

            {/* Team Operator Summary */}
            <section>
                <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                        <h3 className="text-sm font-black text-brand-navy tracking-widest uppercase">Operational Velocity</h3>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Agents Behind Pace" 
                            value={teamStats.agents_behind_pace.toFixed()} 
                            icon={<TrendingDown />} 
                            accentColor="secondary"
                        />
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Agents Above Pace" 
                            value={teamStats.agents_above_pace.toFixed()} 
                            icon={<TrendingUp />} 
                            accentColor="success"
                        />
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Active NEEDS_REVIEW" 
                            value={teamStats.active_needs_review_count.toFixed()} 
                            icon={<ShieldAlert />} 
                            accentColor="primary"
                        />
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Team Net Override" 
                            value={`$${(teamStats.current_month_override || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<BadgeDollarSign />} 
                            accentColor="primary"
                        />
                    </div>
                </div>
            </section>

            {/* Manager Decision Table */}
            <section>
                <div className="flex items-center justify-between mb-5 px-1">
                    <div className="flex items-center gap-3">
                        <h3 className="text-sm font-black text-brand-navy tracking-widest uppercase">Action Requirements Queue</h3>
                    </div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle text-slate-700 border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                                <tr>
                                    <th className="px-6 py-4 w-12">
                                        <input 
                                            type="checkbox" 
                                            className="rounded border-slate-300 text-brand-navy focus:ring-brand-navy shadow-sm cursor-pointer"
                                            checked={actionableAgents.length > 0 && selectedIds.length === actionableAgents.length}
                                            onChange={() => {
                                                if (selectedIds.length === actionableAgents.length) setSelectedIds([]);
                                                else setSelectedIds(actionableAgents.map((a: any) => a.agent_id));
                                            }}
                                        />
                                    </th>
                                    <th className="px-6 py-4 w-1/6">Producer</th>
                                    <th className="px-6 py-4 w-32 border-l border-slate-100 text-right">Current Comm</th>
                                    <th className="px-6 py-4 w-32 border-l border-slate-100 text-right text-brand-navy">Net Margin</th>
                                    <th className="px-6 py-4 w-32 border-l border-slate-100 text-right">Pace %</th>
                                    <th className="px-6 py-4 w-32 border-l border-slate-100 text-right">Projected</th>
                                    <th className="px-6 py-4 w-2/5 border-l border-slate-100 pl-8">System Signal</th>
                                    <th className="px-6 py-4 text-right w-48">Decision Space</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {agentPacing.map((ag: any) => {
                                    const isTargeted = targetUserId === ag.agent_id;
                                    const isCriticalOrBlocked = ag.active_signal === 'CRITICAL_UNDER' || ag.active_signal === 'WEAK_MARGIN';
                                    const isActionable = ['CRITICAL_UNDER', 'WEAK_MARGIN', 'BEHIND_PACE'].includes(ag.active_signal);
                                    return (
                                        <tr key={ag.agent_id} className={`hover:bg-slate-50/60 transition-colors ${
                                            isTargeted ? 'bg-amber-50 shadow-inner' : isCriticalOrBlocked ? 'bg-orange-50/10' : ''
                                        } ${selectedIds.includes(ag.agent_id) ? 'bg-brand-navy/5' : ''}`}>
                                            <td className="px-6 py-4">
                                                {isActionable && (
                                                    <input 
                                                        type="checkbox" 
                                                        className="rounded border-slate-300 text-brand-navy focus:ring-brand-navy shadow-sm cursor-pointer"
                                                        checked={selectedIds.includes(ag.agent_id)}
                                                        onChange={() => setSelectedIds(prev => prev.includes(ag.agent_id) ? prev.filter(x => x !== ag.agent_id) : [...prev, ag.agent_id])}
                                                    />
                                                )}
                                            </td>
                                            <td className="px-6 py-4 font-bold text-slate-900 whitespace-nowrap">{ag.agent_name}</td>
                                            
                                            <td className="px-6 py-4 font-mono text-xs border-l border-slate-100 font-medium text-slate-500 text-right">
                                                ${(ag.current_commission || 0).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 font-mono text-xs font-bold text-brand-navy border-l border-slate-100 text-right">
                                                ${(ag.current_override || 0).toLocaleString()}
                                            </td>
                                            
                                            <td className="px-6 py-4 font-mono text-xs font-bold border-l border-slate-100 text-right">
                                                {ag.pace_percentage > 0 ? ag.pace_percentage.toFixed(0) : 0}%
                                            </td>
                                            <td className="px-6 py-4 font-mono text-xs font-bold border-l border-slate-100 text-right">
                                                ${(ag.projected_finish || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                            </td>
                                            
                                            <td className="px-6 py-4 border-l border-slate-100 pl-8">
                                                <Badge statusType="signal" statusValue={ag.active_signal} />
                                                {ag.unresolved_comp_issues > 0 && ag.active_signal !== 'COMP_REVIEW' && (
                                                    <span className="ml-2 inline-flex items-center text-[10px] px-1.5 py-0.5 rounded text-amber-600 bg-amber-50 font-bold border border-amber-200 shadow-sm uppercase tracking-wider">
                                                        +{ag.unresolved_comp_issues} review{ag.unresolved_comp_issues > 1 ? 's': ''}
                                                    </span>
                                                )}
                                            </td>
                                            
                                            <td className="px-6 py-4 text-right whitespace-nowrap align-middle">
                                                <div className="flex items-center justify-end">
                                                    {renderActionRoute(ag.active_signal, ag.agent_id)}
                                                    {renderSecondaryAction(ag.active_signal, ag)}
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                                {agentPacing.length === 0 && (
                                    <tr><td colSpan={8} className="px-6 py-12 text-center text-slate-400 uppercase tracking-widest text-[10px] font-bold">No Producer Pacing Telemetry Active</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            <AssignTaskDialog 
                isOpen={!!assignTarget}
                onClose={() => setAssignTarget(null)}
                taskType={assignTarget?.signal === 'WEAK_MARGIN' ? 'MARGIN_REVIEW' : 'PACING_INTERVENTION'}
                linkedEntityType="USER"
                linkedEntityId={assignTarget?.id || ''}
                prefillTitle={assignTarget ? `Intervention: [${assignTarget.signal}] ${assignTarget.name}` : ''}
            />

            <BulkActionBar 
                selectedIds={selectedIds}
                onClearSelection={() => setSelectedIds([])}
                isTaskMode={false}
                onAssignTask={() => setIsAssigningBulk(true)}
            />

            <AssignTaskDialog 
                isOpen={isAssigningBulk && selectedIds.length > 0}
                onClose={() => {
                    setIsAssigningBulk(false);
                    setSelectedIds([]);
                }}
                taskType="PACING_INTERVENTION"
                linkedEntityType="USER"
                linkedEntityIds={selectedIds}
                prefillTitle="Manager Signal Intervention (Bulk)"
            />
        </div>
    );
}
