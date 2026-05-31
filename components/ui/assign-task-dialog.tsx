'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useUser } from '@/hooks/use-user';
import { ShieldAlert, Users, Calendar, X, Loader2, CheckCircle2 } from 'lucide-react';

interface AssignTaskDialogProps {
    isOpen: boolean;
    onClose: () => void;
    defaultPriority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    taskType: 'COMP_REVIEW' | 'PACING_INTERVENTION' | 'MARGIN_REVIEW' | 'MANUAL_FOLLOWUP';
    linkedEntityType?: 'POLICY_COMMISSION' | 'MANAGER_SIGNAL' | 'USER';
    linkedEntityId?: string;
    linkedEntityIds?: string[];
    prefillTitle?: string;
}

export function AssignTaskDialog({ isOpen, onClose, defaultPriority = 'HIGH', taskType, linkedEntityType, linkedEntityId, linkedEntityIds, prefillTitle }: AssignTaskDialogProps) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const { data: user } = useUser();
    
    const [title, setTitle] = useState(prefillTitle || '');
    const [description, setDescription] = useState('');
    const [assigneeMode, setAssigneeMode] = useState<'SELF' | 'OTHER'>('SELF');
    const [assignedTo, setAssignedTo] = useState('');
    const [isSuccess, setIsSuccess] = useState(false);

    const createTaskMutation = useMutation({
        mutationFn: async () => {
            if (linkedEntityIds && linkedEntityIds.length > 0) {
                // Bulk Generation Pathway
                return apiClient<any>('/api/tasks/bulk', {
                    method: 'POST',
                    body: JSON.stringify({
                        action: 'CREATE',
                        tasks: linkedEntityIds.map(id => ({
                            task_type: taskType,
                            title,
                            description,
                            priority: defaultPriority,
                            linked_entity_type: linkedEntityType,
                            linked_entity_id: id,
                            assigned_to_user_id: assignedTo || null
                        }))
                    })
                });
            } else {
                // Individual Generation Pathway
                return apiClient<any>('/api/tasks', {
                    method: 'POST',
                    body: JSON.stringify({
                        task_type: taskType,
                        title,
                        description,
                        priority: defaultPriority,
                        linked_entity_type: linkedEntityType,
                        linked_entity_id: linkedEntityId,
                        assigned_to_user_id: assigneeMode === 'SELF' ? user?.id : (assignedTo || null)
                    })
                });
            }
        },
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['system-tasks'] });
            queryClient.invalidateQueries({ queryKey: ['admin-compensation-queue'] });
            queryClient.invalidateQueries({ queryKey: ['performance-pacing'] });
            queryClient.invalidateQueries({ queryKey: ['manager-action'] });
            
            setIsSuccess(true);
            
            setTimeout(() => {
                const generatedTaskId = res?.data?.task?.id;
                
                onClose();
                setTitle('');
                setDescription('');
                setAssignedTo('');
                setAssigneeMode('SELF');
                setIsSuccess(false);
                
                if (generatedTaskId && !(linkedEntityIds && linkedEntityIds.length > 0)) {
                    router.push(`/admin/tasks?highlight=${generatedTaskId}`);
                } else {
                    router.push('/admin/tasks');
                }
            }, 1200);
        }
    });

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm fade-in">
            <div className="bg-slate-900 rounded-xl shadow-2xl border border-slate-800 w-full max-w-lg overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
                    <div className="flex items-center gap-2">
                        {isSuccess ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <ShieldAlert className="w-5 h-5 text-slate-400" />}
                        <h2 className={`text-lg font-bold tracking-tight ${isSuccess ? 'text-emerald-400' : 'text-slate-200'}`}>
                            {isSuccess ? 'Assignment Dispatched' : (linkedEntityIds && linkedEntityIds.length > 0 ? `Assign Operational Ownership (${linkedEntityIds.length} items)` : 'Assign Operational Ownership')}
                        </h2>
                    </div>
                    {!isSuccess && (
                        <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors p-1 hover:bg-slate-800 rounded">
                            <X className="w-5 h-5" />
                        </button>
                    )}
                </div>
                
                {isSuccess ? (
                    <div className="p-12 flex flex-col items-center justify-center text-center space-y-4">
                        <CheckCircle2 className="w-16 h-16 text-emerald-400 animate-bounce" />
                        <div>
                            <p className="text-lg font-bold text-slate-200">Task Successfully Dispatched!</p>
                            <p className="text-sm font-medium text-slate-500 mt-1">Redirecting to your active workload queue natively...</p>
                        </div>
                    </div>
                ) : (
                <div className="p-6 space-y-5">
                    <div>
                        <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-2">Investigation Subject</label>
                        <input 
                            type="text" 
                            className="form-input"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="Enter task header..."
                            autoFocus
                        />
                    </div>
                    
                    <div>
                        <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-2">Required Context (Optional)</label>
                        <textarea 
                            className="form-input min-h-[80px] resize-none"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Briefly isolate the anomaly boundaries requiring human verification..."
                        />
                    </div>

                    <div>
                        <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-2">Designate Owner</label>
                        <div className="flex items-center gap-5 mb-4 p-3 bg-slate-800/50 border border-slate-700 rounded-lg">
                            <label className="flex items-center gap-2 text-sm font-bold text-slate-200 cursor-pointer hover:text-emerald-400 transition-colors">
                                <input type="radio" className="w-4 h-4 text-emerald-500 focus:ring-emerald-500 border-slate-600 bg-slate-800" checked={assigneeMode === 'SELF'} onChange={() => setAssigneeMode('SELF')} />
                                Assign to Me <span className="text-[11px] font-medium text-slate-500 tracking-wide">(Default)</span>
                            </label>
                            <label className="flex items-center gap-2 text-sm font-bold text-slate-200 cursor-pointer hover:text-emerald-400 transition-colors">
                                <input type="radio" className="w-4 h-4 text-emerald-500 focus:ring-emerald-500 border-slate-600 bg-slate-800" checked={assigneeMode === 'OTHER'} onChange={() => setAssigneeMode('OTHER')} />
                                Other Operator
                            </label>
                        </div>
                        
                        {assigneeMode === 'OTHER' && (
                            <div className="relative fade-in">
                                <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                                <input 
                                    type="text" 
                                    className="form-input pl-9 font-mono"
                                    value={assignedTo}
                                    onChange={e => setAssignedTo(e.target.value)}
                                    placeholder="Paste target Admin/Ops USER_ID UUID here..."
                                    autoFocus
                                />
                            </div>
                        )}
                    </div>
                </div>
                )}

                {!isSuccess && (
                <div className="px-6 py-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between">
                    <p className="text-[12px] font-medium tracking-wide text-slate-500">
                        Type: <span className="text-emerald-400">{taskType}</span>
                    </p>
                    <div className="flex gap-3">
                        <button 
                            disabled={createTaskMutation.isPending}
                            onClick={onClose}
                            className="btn-outline text-xs py-2"
                        >
                            Cancel
                        </button>
                        <button 
                            disabled={createTaskMutation.isPending || title.trim() === ''}
                            onClick={() => createTaskMutation.mutate()}
                            className="btn-primary text-xs py-2 inline-flex items-center gap-2"
                        >
                            {createTaskMutation.isPending && <Loader2 className="w-3 h-3 animate-spin"/>}
                            Issue Assignment
                        </button>
                    </div>
                </div>
                )}
            </div>
        </div>
    );
}
