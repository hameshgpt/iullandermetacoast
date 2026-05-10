'use client';

import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { ShieldAlert, Target, User, Clock, CheckCircle2, ArrowRight, Activity, ArrowLeft, Loader2 } from 'lucide-react';
import { CommunicationPanel } from '@/components/communications/CommunicationPanel';
import Link from 'next/link';
import { format } from 'date-fns';

export default function TaskWorkspacePage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    
    // Core payload retrieval combining metadata, context, and history securely natively.
    const { data: response, isLoading } = useQuery({
        queryKey: ['system-tasks', params.id],
        queryFn: () => apiClient<any>(`/api/tasks/${params.id}`)
    });

    const updateStatusMutation = useMutation({
        mutationFn: async (status: string) => {
            return apiClient<any>(`/api/tasks/${params.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status })
            });
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['system-tasks', params.id] })
    });

    if (isLoading) {
        return (
            <div className="p-8 max-w-5xl mx-auto w-full space-y-8 animate-pulse">
                <div className="h-20 w-full bg-slate-200 rounded mb-4" />
                <div className="h-64 w-full bg-slate-100 rounded-xl" />
            </div>
        );
    }

    if (!response?.data) return <div className="p-12 text-center font-bold text-slate-400 uppercase tracking-widest text-sm">Workspace Unavailable</div>;

    const { task, context, history } = response.data;

    const getTypeIcon = (type: string, size = "w-5 h-5") => {
        if (type === 'COMP_REVIEW') return <ShieldAlert className={`${size} text-rose-500`} />;
        if (type === 'PACING_INTERVENTION') return <Target className={`${size} text-orange-500`} />;
        if (type === 'MARGIN_REVIEW') return <Target className={`${size} text-amber-500`} />;
        return <User className={`${size} text-brand-navy`} />;
    };

    // Construct specific resolution mappings bounding outputs natively
    const renderActionPanel = () => {
        if (task.linked_entity_type === 'POLICY_COMMISSION') {
            return (
                <div className="bg-white border border-rose-200 rounded-xl p-6 shadow-sm">
                    <h3 className="text-xs font-black uppercase tracking-wider text-rose-800 mb-4 border-b border-rose-100 pb-2">Commission Triage Tools</h3>
                    <p className="text-sm font-semibold text-slate-600 mb-6">This anomaly must be resolved structurally in the Compensation Queue to re-trigger calculations.</p>
                    <Link 
                        href={`/admin/compensation?queue=NEEDS_REVIEW&commission_id=${task.linked_entity_id}`}
                        className="inline-flex items-center gap-2 px-6 py-3 bg-rose-600 text-white font-bold text-sm rounded-lg hover:bg-rose-700 transition-colors shadow-sm w-full justify-center"
                    >
                        Resolve Queue Entry <ArrowRight className="w-4 h-4" />
                    </Link>
                </div>
            );
        }

        if (task.linked_entity_type === 'MANAGER_SIGNAL' || task.linked_entity_type === 'USER') {
            return (
                <div className="bg-white border border-brand-navy/20 rounded-xl p-6 shadow-sm">
                    <h3 className="text-xs font-black uppercase tracking-wider text-brand-navy mb-4 border-b border-brand-light pb-2">Manager Triage Tools</h3>
                    <p className="text-sm font-semibold text-slate-600 mb-6">Investigate telemetry limits or adjust bounds strictly within Native interfaces natively.</p>
                    <div className="space-y-3">
                        <Link 
                            href={`/admin/users/${task.linked_entity_id}`}
                            className="inline-flex items-center gap-2 px-6 py-3 bg-brand-navy text-white font-bold text-sm rounded-lg hover:bg-slate-800 transition-colors shadow-sm w-full justify-center"
                        >
                            Review Agent Profile <ArrowRight className="w-4 h-4" />
                        </Link>
                        {task.task_type === 'MARGIN_REVIEW' && (
                            <Link 
                                href={`/admin/revenue-intelligence`}
                                className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 font-bold text-sm rounded-lg hover:border-brand-navy hover:text-brand-navy transition-colors shadow-sm w-full justify-center"
                            >
                                Check Institutional Margin <ArrowRight className="w-4 h-4" />
                            </Link>
                        )}
                    </div>
                </div>
            );
        }

        return (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-slate-500 font-bold text-xs uppercase tracking-widest">
                No Linked Triage Targets
            </div>
        );
    };

    // Dynamically render telemetry data explicitly matching V1 Phase 4 guidelines
    const renderContextPanel = () => {
        if (!context) {
            return (
                <div className="bg-yellow-50 text-yellow-800 p-4 rounded-lg text-sm font-semibold border border-yellow-200">
                    Source state unlinked or inaccessible. Investigation restricted to manual bounds.
                </div>
            );
        }

        if (task.linked_entity_type === 'POLICY_COMMISSION') {
            return (
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Queue Status</p>
                        <p className="font-mono text-sm font-bold text-slate-900">{context.comp_status}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Review Reason</p>
                        <p className="font-mono text-sm font-black text-rose-600">{context.review_reason}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Carrier Target</p>
                        <p className="font-bold text-sm text-slate-900">{context.carrier_name}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Mapped Premium</p>
                        <p className="font-mono text-lg font-black text-slate-800">${(context.mapped_premium || 0).toLocaleString()}</p>
                    </div>
                </div>
            );
        }

        if (task.linked_entity_type === 'MANAGER_SIGNAL' || task.linked_entity_type === 'USER') {
            return (
                 <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                     <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Agent</p>
                        <p className="font-bold text-sm text-brand-navy">{context.agent_name}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Pace Percentage</p>
                        <p className="font-mono text-lg font-black text-slate-800">{context.pace_percentage.toFixed(0)}%</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Projected Finish</p>
                        <p className="font-mono text-sm font-black text-slate-800">${(context.projected_finish || 0).toLocaleString()}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Deal Count</p>
                        <p className="font-mono text-sm font-bold text-slate-900">{context.deal_count}</p>
                    </div>
                 </div>
            );
        }

        return null;
    };

    return (
        <div className="py-6 max-w-5xl mx-auto space-y-6 fade-in pb-20">
            {/* Header / Breadcrumb */}
            <div className="flex items-center gap-3 text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                <Link href="/admin/tasks" className="hover:text-brand-navy transition-colors flex items-center gap-1"><ArrowLeft className="w-3 h-3" /> Back to Queue</Link>
            </div>

            {/* Task Main Header Block */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="border-b border-slate-100 p-6 flex flex-col md:flex-row md:items-start justify-between gap-6 bg-slate-50/50">
                    <div className="flex gap-4">
                        <div className="mt-1">
                            {getTypeIcon(task.task_type, "w-8 h-8")}
                        </div>
                        <div>
                            <div className="flex gap-2 items-center mb-2">
                                <span className="text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded bg-brand-light text-brand-navy border border-brand-navy/20">
                                    {task.task_type.replace('_', ' ')}
                                </span>
                                <span className={`text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded border ${
                                    task.status === 'DONE' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                                    task.status === 'IN_PROGRESS' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                                    'bg-rose-100 text-rose-800 border-rose-200'
                                }`}>
                                    {task.status.replace('_', ' ')}
                                </span>
                            </div>
                            <h1 className="text-2xl font-black text-slate-900 tracking-tight">{task.title}</h1>
                            <p className="text-sm font-semibold text-slate-500 mt-2 max-w-2xl leading-relaxed">{task.description || "No manual directive parameters given."}</p>
                        </div>
                    </div>
                    
                    {/* Status Mutation Block natively bound */}
                    <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-col gap-2 min-w-[200px] shadow-sm">
                        {task.status === 'OPEN' && (
                            <button 
                                onClick={() => updateStatusMutation.mutate('IN_PROGRESS')}
                                disabled={updateStatusMutation.isPending}
                                className="w-full inline-flex justify-center items-center gap-2 px-4 py-2 bg-amber-500 text-white font-bold text-xs rounded-lg hover:bg-amber-600 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {updateStatusMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin"/> : <Clock className="w-4 h-4" />} Mark In Progress
                            </button>
                        )}
                        {(task.status === 'OPEN' || task.status === 'IN_PROGRESS') && (
                            <button 
                                onClick={() => updateStatusMutation.mutate('DONE')}
                                disabled={updateStatusMutation.isPending}
                                className="w-full inline-flex justify-center items-center gap-2 px-4 py-2 bg-emerald-600 text-white font-bold text-xs rounded-lg hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
                            >
                                {updateStatusMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin"/> : <CheckCircle2 className="w-4 h-4" />} Resolve Workspace
                            </button>
                        )}
                        {task.status === 'DONE' && (
                            <div className="w-full inline-flex justify-center items-center gap-2 px-4 py-2 bg-slate-100 text-slate-400 font-bold text-xs rounded-lg border border-slate-200 cursor-not-allowed">
                                Workspace Closed
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Matrix Context Framework */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    {/* Live Context */}
                    <section>
                        <div className="flex items-center gap-2 mb-4">
                            <Activity className="w-5 h-5 text-brand-navy" />
                            <h2 className="text-lg font-bold tracking-tight text-slate-800">Live Source Context</h2>
                        </div>
                        {renderContextPanel()}
                    </section>

                    {/* Architectural Action Isolation */}
                    <section>
                        {renderActionPanel()}
                    </section>

                    {/* Task Communications Timeline */}
                    <section>
                        <CommunicationPanel entityType="TASK" entityId={task.id} entityData={task} />
                    </section>
                </div>

                {/* Vertical Audit Pipeline */}
                <div className="lg:col-span-1">
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-600">Audit History</h3>
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-200/50 px-2 py-0.5 rounded-full">{history.length} Event(s)</span>
                        </div>
                        <div className="p-5">
                            {history.length === 0 ? (
                                <p className="text-xs text-center text-slate-400 font-bold uppercase py-8">No events traced.</p>
                            ) : (
                                <div className="space-y-4">
                                    {history.map((h: any, i: number) => (
                                        <div key={h.id} className="flex gap-4 group">
                                            <div className="relative mt-1">
                                                <div className="w-2 h-2 rounded-full bg-slate-300 ring-4 ring-white shadow-sm z-10 relative" />
                                                {i !== history.length - 1 && <div className="absolute top-2 bottom-[-1rem] left-1/2 -ml-[1px] w-[2px] bg-slate-100" />}
                                            </div>
                                            <div className="flex-1 bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                                                <div className="flex items-center justify-between gap-2 mb-1">
                                                    <div className="font-bold text-slate-900 text-xs">{h.action}</div>
                                                    <time className="font-mono text-[9px] font-bold text-slate-400">{format(new Date(h.created_at), 'MMM dd HH:mm')}</time>
                                                </div>
                                                <div className="text-slate-500 text-[10px] font-bold">
                                                    Actor: <span className="text-brand-navy">{h.first_name ? `${h.first_name} ${h.last_name}` : 'SYSTEM'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
