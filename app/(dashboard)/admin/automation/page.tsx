'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { ShieldAlert, Cpu, Settings2, Activity, Clock } from 'lucide-react';

export default function AutomationLogPage() {
    const { data: response, isLoading } = useQuery({
        queryKey: ['admin-automation-logs'],
        queryFn: () => apiClient<any>('/api/admin/automation')
    });

    if (isLoading) {
        return (
            <div className="p-8 max-w-5xl mx-auto w-full space-y-8 animate-pulse">
                <div className="h-8 w-64 bg-slate-200 rounded mb-6" />
                <div className="h-96 w-full bg-slate-100 rounded-xl" />
            </div>
        );
    }

    const logs = response?.data || [];

    const getRuleTypeColor = (ruleName: string) => {
        if (ruleName.includes('COMP_REVIEW')) return 'bg-brand-navy text-white';
        if (ruleName.includes('PACING') || ruleName.includes('MARGIN')) return 'bg-amber-100 text-amber-800';
        if (ruleName.includes('STALE') || ruleName.includes('ESCALATE')) return 'bg-rose-100 text-rose-800';
        return 'bg-slate-100 text-slate-800';
    };

    return (
        <div className="p-8 max-w-5xl mx-auto space-y-8 fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <Cpu className="w-6 h-6 text-brand-navy" /> Workflow Automation Engine
                    </h1>
                    <p className="text-sm font-semibold text-slate-500 mt-1 max-w-2xl">
                        Deterministic JIT (Just-in-Time) workflow orchestrator strictly governed by exact idempotency limits natively validating truth mechanically safely.
                    </p>
                </div>
            </div>

            {/* AUTOMATION LOG TABLE */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row items-center justify-between gap-4">
                    <h2 className="text-sm font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-600" /> Active Evaluation Log
                    </h2>
                    
                    <div className="bg-indigo-50 border border-indigo-100 text-indigo-700 px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2">
                        <Settings2 className="w-3.5 h-3.5" /> 
                        Financial Automations: Disabled 
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left align-middle text-slate-600 border-collapse -mt-1">
                        <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100 sticky top-0">
                            <tr>
                                <th className="px-6 py-4 font-black">Event Key / Timestamp</th>
                                <th className="px-6 py-4 font-black">Execution Vector</th>
                                <th className="px-6 py-4 font-black">Entity Scope</th>
                                <th className="px-6 py-4 font-black">JIT Identity Key</th>
                                <th className="px-6 py-4 font-black text-right">Determinants</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {logs.map((log: any) => (
                                <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-6 py-5 font-bold text-slate-900">
                                        <div className="flex flex-col gap-1">
                                            <span className="font-mono text-xs text-slate-500">{new Date(log.created_at).toLocaleString()}</span>
                                            <span className="text-[10px] text-slate-400 font-mono tracking-tight">{log.id.split('-')[0]}...</span>
                                        </div>
                                    </td>
                                    
                                    <td className="px-6 py-5">
                                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full inline-block ${getRuleTypeColor(log.rule_name)}`}>
                                            {log.rule_name.replace('AUTO_', '')}
                                        </span>
                                    </td>
                                    
                                    <td className="px-6 py-5">
                                        <div className="flex flex-col">
                                            <span className="text-xs font-black text-slate-700 uppercase">{log.linked_entity_type}</span>
                                            <span className="text-xs font-mono text-brand-navy font-bold">{log.linked_entity_id.split('-')[0]}</span>
                                        </div>
                                    </td>
                                    
                                    <td className="px-6 py-5">
                                        <div className="inline-flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded text-xs font-mono font-bold text-slate-600">
                                            <Clock className="w-3 h-3 text-slate-400" />
                                            {log.period_key}
                                        </div>
                                    </td>

                                    <td className="px-6 py-5 text-right font-black tracking-widest uppercase text-emerald-600 text-[10px]">
                                        {log.action_taken}
                                    </td>
                                </tr>
                            ))}
                            {logs.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center">
                                        <span className="text-slate-400 font-bold uppercase tracking-widest text-xs flex flex-col items-center gap-2">
                                            <ShieldAlert className="w-6 h-6 text-slate-300" />
                                            No Automated Constraints Fired
                                        </span>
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
