'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from './loading-spinner';
import { ErrorState } from './error-state';
import { hasCapability, useUser } from '@/hooks/use-user';
import { MessageSquarePlus } from 'lucide-react';

interface NotesPanelProps {
    entityType: 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'RECRUITING_CANDIDATE';
    entityId: string;
}

export function NotesPanel({ entityType, entityId }: NotesPanelProps) {
    const queryClient = useQueryClient();
    const { data: user } = useUser();
    const [content, setContent] = React.useState('');
    const [visibility, setVisibility] = React.useState<'PUBLIC' | 'AGENCY_INTERNAL' | 'MANAGEMENT_ONLY'>('AGENCY_INTERNAL');

    // Exact isolation querying dynamically based on entity hooks natively
    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.notes.byEntity(entityType, entityId),
        queryFn: () => apiClient<any>(`/api/notes?entityType=${entityType}&entityId=${entityId}`)
    });

    const isManagement = hasCapability(user, ['MANAGER', 'ADMIN', 'OPS']);

    const mutation = useMutation({
        mutationFn: (newNote: any) => apiClient<any>('/api/notes', {
            method: 'POST',
            body: JSON.stringify(newNote)
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.notes.byEntity(entityType, entityId) });
            setContent('');
            setVisibility('AGENCY_INTERNAL');
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!content.trim()) return;
        mutation.mutate({
            entity_type: entityType,
            entity_id: entityId,
            content,
            visibility
        });
    };

    if (isLoading) return <div className="p-4 border rounded-md"><LoadingSpinner /></div>;
    if (isError) return <ErrorState message={error.message} compact />;

    const notes = response?.data?.items || [];

    return (
        <div className="bg-white border text-sm border-slate-200 rounded-lg overflow-hidden flex flex-col max-h-[500px] shadow-sm">
            <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-brand-navy flex items-center justify-between">
                <span>Activity Timeline ({notes.length})</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 relative">
                <div className="absolute top-0 bottom-0 left-8 w-px bg-slate-200 z-0"></div>
                
                <div className="space-y-6 relative z-10">
                    {notes.length === 0 ? (
                        <div className="text-center text-slate-400 italic py-8 bg-white pl-4 relative">No activity recorded yet.</div>
                    ) : (
                        notes.map((note: any) => (
                            <div key={note.id} className="relative flex gap-4">
                                <div className="mt-4 w-4 h-4 rounded-full bg-brand-accent shadow-sm border-2 border-white shrink-0 z-10 ml-0.5"></div>
                                <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm w-[90%] flex-1">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="font-semibold text-brand-navy">{note.author_name}</span>
                                        <span className="text-[11px] text-slate-500 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100 uppercase tracking-wide">
                                            {new Date(note.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                                        </span>
                                    </div>
                                    <div className="whitespace-pre-wrap text-slate-700 leading-relaxed text-sm">{note.content}</div>
                                    {note.visibility === 'MANAGEMENT_ONLY' && (
                                        <span className="mt-3 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-100">
                                            MGT ONLY
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200">
                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                    <textarea 
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Log an activity or note..."
                        className="w-full text-sm rounded-md border-slate-300 shadow-sm focus:border-brand-navy focus:ring-brand-navy p-3 border resize-none"
                        rows={3}
                    />
                    <div className="flex items-center justify-between">
                        <select 
                            value={visibility}
                            onChange={(e) => setVisibility(e.target.value as any)}
                            className="text-xs py-1.5 px-2 border border-slate-300 rounded focus:ring-brand-navy outline-none bg-white font-medium text-slate-700 shadow-sm"
                        >
                            <option value="PUBLIC">Standard Log</option>
                            <option value="AGENCY_INTERNAL">Agency Internal</option>
                            {isManagement && <option value="MANAGEMENT_ONLY">Management Sensitive</option>}
                        </select>
                        <button 
                            type="submit" 
                            disabled={mutation.isPending || !content.trim()}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-slate disabled:opacity-50 transition-all"
                        >
                            {mutation.isPending ? <LoadingSpinner size="sm" className="mr-2" /> : <MessageSquarePlus className="w-4 h-4 mr-2" />}
                            Post Log
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
