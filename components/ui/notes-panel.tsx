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
    if (isError) return <ErrorState message={error.message} />;

    const notes = response?.data?.items || [];

    return (
        <div className="bg-white border text-sm border-slate-200 rounded-lg overflow-hidden flex flex-col h-[500px]">
            <div className="p-3 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800 flex items-center justify-between">
                <span>Notes ({notes.length})</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {notes.length === 0 ? (
                    <div className="text-center text-slate-400 italic py-8">No notes yet.</div>
                ) : (
                    notes.map((note: any) => (
                        <div key={note.id} className="bg-slate-50 rounded-md p-3 text-slate-700">
                            <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-200">
                                <span className="font-semibold text-blue-700">{note.author_name}</span>
                                <span className="text-xs text-slate-500 font-mono">
                                    {new Date(note.created_at).toLocaleDateString()}
                                </span>
                            </div>
                            <div className="whitespace-pre-wrap">{note.content}</div>
                            {note.visibility === 'MANAGEMENT_ONLY' && (
                                <span className="mt-2 inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">
                                    MGT ONLY
                                </span>
                            )}
                        </div>
                    ))
                )}
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200">
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                    <textarea 
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Add a new note..."
                        className="w-full text-sm rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                        rows={3}
                    />
                    <div className="flex items-center justify-between">
                        <select 
                            value={visibility}
                            onChange={(e) => setVisibility(e.target.value as any)}
                            className="text-xs py-1 px-2 border border-slate-300 rounded focus:ring-blue-500 bg-white"
                        >
                            <option value="PUBLIC">Public</option>
                            <option value="AGENCY_INTERNAL">Agency Internal</option>
                            {isManagement && <option value="MANAGEMENT_ONLY">Management Only</option>}
                        </select>
                        <button 
                            type="submit" 
                            disabled={mutation.isPending || !content.trim()}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50 transition-colors"
                        >
                            {mutation.isPending ? <LoadingSpinner size="sm" className="mr-1" /> : <MessageSquarePlus className="w-3 h-3 mr-1" />}
                            Post
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
