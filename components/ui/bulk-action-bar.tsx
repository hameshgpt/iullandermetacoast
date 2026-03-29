'use client';

import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { CheckSquare, LayoutGrid, X, Loader2, CheckCircle2, Clock } from 'lucide-react';

interface BulkActionBarProps {
    selectedIds: string[];
    onClearSelection: () => void;
    
    // Provided if running over existing Tasks
    isTaskMode?: boolean;
    
    // Provided if binding target arrays into Task Generations
    onAssignTask?: () => void;
}

export function BulkActionBar({ selectedIds, onClearSelection, isTaskMode, onAssignTask }: BulkActionBarProps) {
    const queryClient = useQueryClient();

    const updateStatusMutation = useMutation({
        mutationFn: async (status: string) => {
            return apiClient<any>('/api/tasks/bulk', {
                method: 'POST',
                body: JSON.stringify({ action: 'UPDATE_STATUS', task_ids: selectedIds, status })
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['system-tasks'] });
            onClearSelection();
        }
    });

    if (selectedIds.length === 0) return null;

    return (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 fade-in will-change-transform">
            <div className="bg-slate-900 shadow-2xl rounded-full border border-slate-700 p-2 flex items-center justify-between gap-6 overflow-hidden">
                
                <div className="flex items-center gap-3 pl-4">
                    <div className="flex -space-x-1.5 shrink-0">
                        {selectedIds.slice(0,3).map((_, i) => (
                            <div key={i} className="w-5 h-5 rounded-full bg-brand-navy border border-slate-900 flex items-center justify-center shrink-0">
                                <CheckSquare className="w-2.5 h-2.5 text-white" />
                            </div>
                        ))}
                        {selectedIds.length > 3 && (
                            <div className="w-5 h-5 rounded-full bg-slate-700 border border-slate-900 flex items-center justify-center text-[8px] font-bold text-white shrink-0">
                                +{selectedIds.length - 3}
                            </div>
                        )}
                    </div>
                    <div>
                        <p className="text-white text-xs font-bold whitespace-nowrap">{selectedIds.length} Record(s) Selected</p>
                        <p className="text-slate-400 text-[10px] font-medium tracking-wider uppercase">Bulk Operations Active</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 pr-2 border-l border-slate-800 pl-4 py-1">
                    {isTaskMode ? (
                        <>
                            <button 
                                onClick={() => updateStatusMutation.mutate('IN_PROGRESS')}
                                disabled={updateStatusMutation.isPending}
                                className="px-4 py-1.5 rounded-full bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-white transition-colors text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5"
                            >
                                {updateStatusMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin"/> : <Clock className="w-3 h-3" />} Progress
                            </button>
                            <button 
                                onClick={() => updateStatusMutation.mutate('DONE')}
                                disabled={updateStatusMutation.isPending}
                                className="px-4 py-1.5 rounded-full bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-colors text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5"
                            >
                                {updateStatusMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin"/> : <CheckCircle2 className="w-3 h-3" />} Complete
                            </button>
                            {onAssignTask && (
                                <button 
                                    onClick={onAssignTask}
                                    className="px-4 py-1.5 rounded-full bg-brand-navy/30 text-brand-light hover:bg-brand-navy hover:text-white transition-colors text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5"
                                >
                                    <LayoutGrid className="w-3 h-3" /> Assign Owner
                                </button>
                            )}
                        </>
                    ) : (
                        <>
                            {onAssignTask && (
                                <button 
                                    onClick={onAssignTask}
                                    className="px-4 py-1.5 rounded-full bg-brand-light text-brand-navy border border-brand-navy/20 hover:bg-brand-navy hover:text-white transition-colors text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5"
                                >
                                    <LayoutGrid className="w-3 h-3" /> Batch Delegate / Assign Task
                                </button>
                            )}
                        </>
                    )}

                    <button 
                        onClick={onClearSelection}
                        className="ml-2 w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white hover:bg-rose-500/20 transition-colors"
                        title="Clear Selection"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

            </div>
        </div>
    );
}
