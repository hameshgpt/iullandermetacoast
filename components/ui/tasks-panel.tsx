'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from './loading-spinner';
import { ErrorState } from './error-state';
import { CheckCircle, Circle, PlusCircle } from 'lucide-react';

interface TasksPanelProps {
    entityType: 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'RECRUITING_CANDIDATE';
    entityId: string;
}

export function TasksPanel({ entityType, entityId }: TasksPanelProps) {
    const queryClient = useQueryClient();
    const [title, setTitle] = React.useState('');
    const [dueDate, setDueDate] = React.useState('');

    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.tasks.byEntity(entityType, entityId),
        queryFn: () => apiClient<any>(`/api/tasks?linked_entity_type=${entityType}&linked_entity_id=${entityId}`)
    });

    const createMutation = useMutation({
        mutationFn: (newTask: any) => apiClient<any>('/api/tasks', {
            method: 'POST',
            body: JSON.stringify(newTask)
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byEntity(entityType, entityId) });
            setTitle('');
            setDueDate('');
        }
    });

    const completeMutation = useMutation({
        mutationFn: (taskId: string) => apiClient<any>(`/api/tasks/${taskId}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'COMPLETED' })
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.tasks.byEntity(entityType, entityId) });
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        createMutation.mutate({
            linked_entity_type: entityType,
            linked_entity_id: entityId,
            task_type: 'MANUAL_FOLLOWUP',
            title,
            due_date: dueDate || undefined
        });
    };

    if (isLoading) return <div className="p-4 border rounded-md"><LoadingSpinner /></div>;
    if (isError) return <ErrorState message={error.message} compact />;

    const tasks = response?.data?.items || [];
    const openTasks = tasks.filter((t: any) => t.status === 'PENDING');
    const closedTasks = tasks.filter((t: any) => t.status !== 'PENDING');

    return (
        <div className="bg-slate-900 border text-sm border-slate-800 rounded-lg overflow-hidden flex flex-col max-h-[500px]">
            <div className="p-3 bg-slate-800 border-b border-slate-800 font-semibold text-slate-200 flex items-center justify-between">
                <span>Tasks ({openTasks.length} Open)</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {tasks.length === 0 ? (
                    <div className="text-center text-slate-400 italic py-8">No tasks yet.</div>
                ) : (
                    <>
                        {openTasks.map((task: any) => (
                            <div key={task.id} className="flex items-start gap-3 bg-slate-900 border border-slate-800 rounded-md p-3 shadow-xl hover:shadow transition-shadow">
                                <button onClick={() => completeMutation.mutate(task.id)} className="mt-0.5 text-slate-300 hover:text-green-500 transition-colors">
                                    <Circle className="h-5 w-5" />
                                </button>
                                <div>
                                    <p className="font-medium text-slate-100 leading-tight">{task.title}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${task.system_origin ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                                            {task.system_origin ? 'SYSTEM' : 'MANUAL'}
                                        </span>
                                        {task.due_date && <span className="text-xs text-rose-400 font-medium">Due {new Date(task.due_date).toLocaleDateString()}</span>}
                                    </div>
                                </div>
                            </div>
                        ))}

                        {closedTasks.length > 0 && <div className="border-t border-slate-800 pt-4 mt-4 text-[13px] font-medium text-slate-500 tracking-wide">Completed</div>}
                        
                        {closedTasks.map((task: any) => (
                            <div key={task.id} className="flex items-start gap-3 opacity-60 bg-slate-800 border border-slate-800 rounded-md p-3">
                                <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                                <div>
                                    <p className="font-medium text-slate-300 line-through leading-tight">{task.title}</p>
                                    {task.completed_at && <p className="text-xs text-slate-500 mt-1">Closed {new Date(task.completed_at).toLocaleDateString()}</p>}
                                </div>
                            </div>
                        ))}
                    </>
                )}
            </div>

            <div className="p-3 bg-slate-800 border-t border-slate-800">
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                    <input 
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="New task title..."
                        className="w-full text-sm rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 p-2 border"
                    />
                    <div className="flex items-center justify-between gap-2">
                        <input 
                            type="datetime-local"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            className="text-xs p-1.5 border border-slate-700 rounded focus:ring-blue-500 bg-slate-900"
                        />
                        <button 
                            type="submit" 
                            disabled={createMutation.isPending || !title.trim()}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xl hover:bg-blue-900/300 disabled:opacity-50 transition-colors"
                        >
                            {createMutation.isPending ? <LoadingSpinner size="sm" className="mr-1" /> : <PlusCircle className="w-3 h-3 mr-1" />}
                            Add
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
