'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from './loading-spinner';
import { ErrorState } from './error-state';
import { PhoneCall, Mail, MessageSquare, Send } from 'lucide-react';

interface ContactAttemptsPanelProps {
    entityType: 'lead_id' | 'client_id';
    entityId: string;
}

export function ContactAttemptsPanel({ entityType, entityId }: ContactAttemptsPanelProps) {
    const queryClient = useQueryClient();
    const [method, setMethod] = React.useState<'CALL' | 'EMAIL' | 'SMS'>('CALL');
    const [disposition, setDisposition] = React.useState<'NO_ANSWER' | 'LEFT_VOICEMAIL' | 'SPOKE_TO_TARGET' | 'WRONG_NUMBER' | 'BOUNCED' | 'DELIVERED'>('LEFT_VOICEMAIL');
    const [notes, setNotes] = React.useState('');

    // Fetch parameters seamlessly matching physical backend strict exact linkage boundaries
    const { data: response, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.contactAttempts.byEntity(entityType, entityId),
        queryFn: () => apiClient<any>(`/api/contact-attempts?${entityType}=${entityId}`)
    });

    const mutation = useMutation({
        mutationFn: (attempt: any) => {
            const payload = { ...attempt, [entityType]: entityId };
            return apiClient<any>('/api/contact-attempts', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.contactAttempts.byEntity(entityType, entityId) });
            setNotes('');
            setMethod('CALL');
            setDisposition('LEFT_VOICEMAIL');
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate({
            method,
            disposition,
            notes: notes || undefined
        });
    };

    if (isLoading) return <div className="p-4 border border-slate-800 rounded-md"><LoadingSpinner /></div>;
    if (isError) return <ErrorState message={error.message} compact />;

    const attempts = response?.data?.items || [];

    const iconMap = {
        CALL: <PhoneCall className="h-4 w-4" />,
        EMAIL: <Mail className="h-4 w-4" />,
        SMS: <MessageSquare className="h-4 w-4" />
    };

    return (
        <div className="bg-slate-900 border text-sm border-slate-800 rounded-2xl overflow-hidden flex flex-col max-h-[500px] shadow-xl">
            <div className="p-3 bg-slate-950/60 border-b border-slate-800 font-semibold text-slate-200 flex items-center justify-between">
                <span>Contact Attempts ({attempts.length})</span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {attempts.length === 0 ? (
                    <div className="text-center text-slate-500 italic py-8">No outreach logged yet.</div>
                ) : (
                    <div className="relative border-l border-slate-700 ml-3 space-y-6">
                        {attempts.map((attempt: any) => (
                            <div key={attempt.id} className="relative pl-6">
                                <span className="absolute -left-3.5 top-1 h-7 w-7 rounded-full bg-slate-800 flex items-center justify-center ring-4 ring-slate-900 border border-slate-700 text-slate-400">
                                    {iconMap[attempt.method as keyof typeof iconMap]}
                                </span>
                                <div className="bg-slate-800 border border-slate-700 rounded-md p-3 shadow-xl">
                                    <div className="flex items-center justify-between gap-4 mb-1">
                                        <span className="font-semibold text-slate-100">{attempt.method} <span className="text-slate-400 font-normal ml-1">→ {attempt.disposition.replace(/_/g, ' ')}</span></span>
                                        <span className="text-xs text-slate-500 font-mono whitespace-nowrap">
                                            {new Date(attempt.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}
                                        </span>
                                    </div>
                                    <div className="text-xs text-blue-400 mb-2">By {attempt.agent_name || 'Agent'}</div>
                                    {attempt.notes && <div className="text-slate-300 italic border-l-2 border-slate-600 pl-2 ml-1">{attempt.notes}</div>}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="p-3 bg-slate-950/60 border-t border-slate-800">
                <form onSubmit={handleSubmit} className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                        <select 
                            value={method}
                            onChange={(e) => setMethod(e.target.value as any)}
                            className="text-xs py-1.5 px-2 border border-slate-700 rounded focus:ring-blue-500 bg-slate-800 text-slate-200"
                        >
                            <option value="CALL">Call</option>
                            <option value="EMAIL">Email</option>
                            <option value="SMS">SMS</option>
                        </select>
                        <select 
                            value={disposition}
                            onChange={(e) => setDisposition(e.target.value as any)}
                            className="text-xs py-1.5 px-2 border border-slate-700 rounded focus:ring-blue-500 bg-slate-800 text-slate-200"
                        >
                            <option value="LEFT_VOICEMAIL">Left Voicemail</option>
                            <option value="NO_ANSWER">No Answer</option>
                            <option value="SPOKE_TO_TARGET">Spoke to Target</option>
                            <option value="WRONG_NUMBER">Wrong Number</option>
                            <option value="BOUNCED">Email Bounced</option>
                            <option value="DELIVERED">Delivered</option>
                        </select>
                    </div>
                    <textarea 
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Optional call notes..."
                        className="w-full text-xs rounded-md border-slate-700 shadow-xl focus:border-blue-500 focus:ring-blue-500 p-2 border bg-slate-800 text-slate-200 placeholder-slate-500"
                        rows={2}
                    />
                    <div className="flex justify-end mt-1">
                        <button 
                            type="submit" 
                            disabled={mutation.isPending}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50 transition-colors"
                        >
                            {mutation.isPending ? <LoadingSpinner size="sm" className="mr-1" /> : <Send className="w-3 h-3 mr-1" />}
                            Log Attempt
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
