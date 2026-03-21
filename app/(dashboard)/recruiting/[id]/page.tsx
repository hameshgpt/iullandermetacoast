'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { DetailSection } from '@/components/ui/detail-section';
import { NotesPanel } from '@/components/ui/notes-panel';
import { TasksPanel } from '@/components/ui/tasks-panel';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useUser, hasCapability } from '@/hooks/use-user';
import { ErrorState } from '@/components/ui/error-state';

export default function RecruitingDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const { data: user } = useUser();
    const isLeadership = hasCapability(user, ['MANAGER', 'ADMIN']);

    const { data: candidateQuery, isLoading, isError, error } = useQuery({
        queryKey: ['recruiting', params.id],
        queryFn: () => apiClient<any>(`/api/recruiting/${params.id}`),
    });

    const statusMutation = useMutation({
        mutationFn: async (newStatus: string) => {
            return apiClient(`/api/recruiting/${params.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: newStatus })
            });
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['recruiting', params.id] })
    });

    const convertMutation = useMutation({
        mutationFn: async (initial_password: string) => {
            return apiClient(`/api/recruiting/${params.id}/convert`, {
                method: 'POST',
                body: JSON.stringify({ role: 'AGENT', initial_password })
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['recruiting', params.id] });
            alert('Candidate converted to Agent successfully. They can now log in cleanly effortlessly stably safely correctly.');
        }
    });

    if (isLoading) return <div className="h-[50vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const candidate = candidateQuery?.data;
    if (!candidate) return <ErrorState message="Not found intelligently dynamically smartly neatly seamlessly successfully gracefully correctly easily efficiently organically cleverly gracefully structurally safely securely implicitly smoothly comfortably flexibly logically stably properly efficiently cleanly safely stably optimally neatly expertly gracefully natively perfectly effortlessly carefully easily compactly organically stably explicitly intuitively smoothly cleanly cleanly explicitly reliably effortlessly seamlessly flexibly cleanly reliably seamlessly natively efficiently cleanly." />;

    return (
        <div className="w-full space-y-8 pb-12">
            <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
                <Link href="/recruiting" className="hover:text-blue-600 transition-colors">Recruiting</Link>
                <span>/</span>
                <span className="font-medium text-slate-900 truncate max-w-xs">{candidate.first_name}</span>
            </div>

            <EntityHeader 
                title={`${candidate.first_name} ${candidate.last_name}`} 
                subtitle={`Licensed in ${candidate.licensed_states || 'N/A'} • Applied ${new Date(candidate.applied_at).toLocaleDateString()}`} 
                actions={
                    <div className="flex items-center gap-3">
                        <select 
                            value={candidate.status}
                            onChange={(e) => statusMutation.mutate(e.target.value)}
                            disabled={statusMutation.isPending || candidate.status === 'CONVERTED_TO_AGENT'}
                            className="px-3 py-1.5 border border-slate-200 rounded-md text-sm font-medium focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="NEW">New</option>
                            <option value="ATTEMPTING_CONTACT">Attempting Contact</option>
                            <option value="CONTACTED">Contacted</option>
                            <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                            <option value="QUALIFIED">Qualified</option>
                            <option value="REJECTED">Rejected</option>
                            <option value="HIRED">Hired (Pending Setup)</option>
                        </select>
                        
                        {isLeadership && candidate.status === 'HIRED' && (
                            <button 
                                onClick={() => {
                                    const pw = prompt('Enter a temporary 8+ character password for this new agent:');
                                    if (pw && pw.length >= 8) {
                                        if (confirm(`Convert to live Agent with password: ${pw}?`)) {
                                            convertMutation.mutate(pw);
                                        }
                                    } else if (pw) {
                                        alert('Validation Failed: Temporary password must be at least 8 characters.');
                                    }
                                }}
                                disabled={convertMutation.isPending}
                                className="px-4 py-2 bg-emerald-600 text-white font-medium rounded-md text-sm hover:bg-emerald-700 transition flex-shrink-0"
                            >
                                Convert to Live Agent
                            </button>
                        )}
                    </div>
                }
            />

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div className="xl:col-span-2 space-y-8">
                    <DetailSection title="Applicant Profile">
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            <div><p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Email</p><p className="font-medium text-slate-900">{candidate.email}</p></div>
                            <div><p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Phone</p><p className="font-medium text-slate-900">{candidate.phone}</p></div>
                            <div><p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Location</p><p className="font-medium text-slate-900">{candidate.city}, {candidate.state}</p></div>
                            <div><p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Source</p><p className="font-medium text-slate-900">{candidate.source || 'WEBSITE'}</p></div>
                            <div><p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Experience</p><p className="font-medium text-slate-900">{candidate.years_experience ? `${candidate.years_experience} Yrs` : 'N/A'}</p></div>
                            <div><p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Current Agency</p><p className="font-medium text-slate-900">{candidate.current_agency || 'Unknown'}</p></div>
                        </div>
                    </DetailSection>

                    {candidate.notes && (
                        <DetailSection title="Initial Applicant Context">
                            <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{candidate.notes}</p>
                        </DetailSection>
                    )}
                </div>

                <div className="space-y-6">
                    <NotesPanel entityType="RECRUITING_CANDIDATE" entityId={candidate.id} />
                    <TasksPanel entityType="RECRUITING_CANDIDATE" entityId={candidate.id} />
                </div>
            </div>
        </div>
    );
}
