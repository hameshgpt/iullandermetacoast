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
import toast from 'react-hot-toast';
import { ConvertCandidateModal } from '@/components/recruiting/convert-candidate-modal';
import { ActivityTimeline } from '@/components/ui/activity-timeline';
import { ErrorState } from '@/components/ui/error-state';

export default function RecruitingDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const { data: user } = useUser();
    const isLeadership = hasCapability(user, ['MANAGER', 'ADMIN', 'RECRUITER']);
    const [isConvertModalOpen, setIsConvertModalOpen] = React.useState(false);

    const { data: responseData, isLoading, isError, error } = useQuery({
        queryKey: ['recruiting', params.id],
        queryFn: () => apiClient<any>(`/api/recruiting/${params.id}`),
    });

    const { data: recruitersData } = useQuery({
        queryKey: ['recruiters-options'],
        queryFn: () => apiClient<any>('/api/options/recruiters')
    });
    
    const recruiters = recruitersData?.data || [];

    const statusMutation = useMutation({
        mutationFn: async (newStage: string) => {
            return apiClient(`/api/recruiting/${params.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ stage: newStage })
            });
        },
        onSuccess: () => {
            toast.success('Pipeline stage updated.');
            queryClient.invalidateQueries({ queryKey: ['recruiting', params.id] });
        },
        onError: (err: any) => toast.error(err.message || 'Transition blocked by Rules Engine.')
    });

    const assignMutation = useMutation({
        mutationFn: async (recruiterId: string | null) => {
            return apiClient(`/api/recruiting/${params.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ assigned_recruiter_id: recruiterId })
            });
        },
        onSuccess: () => {
            toast.success('Ownership transferred cleanly.');
            queryClient.invalidateQueries({ queryKey: ['recruiting', params.id] });
        }
    });

    const convertMutation = useMutation({
        mutationFn: async ({ pw, manager_id }: { pw: string, manager_id: string }) => {
            return apiClient(`/api/recruiting/${params.id}/convert`, {
                method: 'POST',
                body: JSON.stringify({ role: 'AGENT', initial_password: pw, manager_id })
            });
        },
        onSuccess: () => {
            toast.success('Candidate converted to Agent successfully.');
            queryClient.invalidateQueries({ queryKey: ['recruiting', params.id] });
            setIsConvertModalOpen(false);
        },
        onError: (err: any) => {
            toast.error(err.message || 'Failed to convert candidate.');
        }
    });

    const resolveSLAMutation = useMutation({
        mutationFn: async () => {
            return apiClient(`/api/recruiting/${params.id}/resolve-sla`, { method: 'POST' });
        },
        onSuccess: () => {
            toast.success('SLA breach resolved. Record unlocked.');
            queryClient.invalidateQueries({ queryKey: ['recruiting', params.id] });
        },
        onError: (err: any) => toast.error(err.message || 'Failed to resolve SLA.')
    });

    if (isLoading) return <div className="h-[50vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const candidate = responseData?.data;
    const timelineEvents = responseData?.meta?.timeline || [];
    if (!candidate) return <ErrorState message="Candidate not found." />;

    const isLocked = candidate.sla_status === 'BREACHED';
    const isOwner = user?.id === candidate.owner_user_id;
    const isAdmin = user?.role === 'ADMIN';
    const canResolve = isLocked && (isOwner || isAdmin || user?.role === 'MANAGER');

    // Map system_events to ActivityTimeline shape
    const mappedLogs = timelineEvents.map((evt: any) => ({
        id: evt.id,
        action: evt.event_type.replace(/_/g, ' '),
        actor_name: evt.actor_first_name ? `${evt.actor_first_name} ${evt.actor_last_name}` : undefined,
        created_at: evt.created_at,
        details: evt.payload ? JSON.stringify(evt.payload) : undefined,
        event_type: evt.event_type
    }));

    return (
        <div className="w-full space-y-8 pb-12">
            <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
                <Link href="/recruiting" className="hover:text-blue-600 transition-colors">Recruiting</Link>
                <span>/</span>
                <span className="font-medium text-slate-100 truncate max-w-xs">{candidate.first_name}</span>
            </div>

            <EntityHeader 
                title={`${candidate.first_name} ${candidate.last_name}`} 
                subtitle={`Licensed in ${candidate.licensed_states || 'N/A'} • Applied ${new Date(candidate.applied_at).toLocaleDateString()}`}
                badge={
                    <div className="flex items-center gap-2 flex-wrap">
                        {isLocked && (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300 tracking-wide uppercase">
                                🔒 LOCKED — SLA BREACH
                                {candidate.escalation_level && candidate.escalation_level !== 'NONE' && (
                                    <span className="ml-1.5 text-rose-400">• Escalated to {candidate.escalation_level}</span>
                                )}
                            </span>
                        )}
                        {!isLocked && candidate.sla_status === 'WARNING' && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                ⚠ SLA Warning
                            </span>
                        )}
                        {candidate.assigned_recruiter_id ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800">
                                Assigned to {candidate.recruiter_first_name} {candidate.recruiter_last_name}
                            </span>
                        ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                Unassigned
                            </span>
                        )}
                    </div>
                } 
                actions={
                    <div className="flex items-center gap-3">
                        {canResolve && (
                            <button
                                onClick={() => resolveSLAMutation.mutate()}
                                disabled={resolveSLAMutation.isPending}
                                className="px-4 py-2 bg-red-600 text-white font-semibold rounded-md text-sm hover:bg-red-700 transition flex-shrink-0"
                            >
                                {resolveSLAMutation.isPending ? 'Resolving...' : 'Resolve SLA'}
                            </button>
                        )}
                        <select 
                            value={candidate.stage}
                            onChange={(e) => statusMutation.mutate(e.target.value)}
                            disabled={statusMutation.isPending || candidate.stage === 'HIRED' || (isLocked && !isAdmin)}
                            className={`px-3 py-1.5 border rounded-md text-sm font-medium focus:ring-2 focus:ring-blue-500 ${
                                isLocked && !isAdmin ? 'border-red-300 bg-rose-900/30 text-red-400 cursor-not-allowed' : 'border-slate-800'
                            }`}
                        >
                            <option value="NEW">New</option>
                            <option value="CONTACTED">Contacted</option>
                            <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                            <option value="QUALIFIED">Qualified</option>
                            <option value="REJECTED">Rejected</option>
                            <option value="HIRED">Hired (Pending Setup)</option>
                        </select>
                        
                        {isLeadership && candidate.stage === 'HIRED' && (
                            <button 
                                onClick={() => setIsConvertModalOpen(true)}
                                disabled={convertMutation.isPending}
                                className="px-4 py-2 bg-emerald-600 text-white font-medium rounded-md text-sm hover:bg-emerald-700 transition flex-shrink-0"
                            >
                                Convert to Live Agent
                            </button>
                        )}
                    </div>
                }
            />

            <ConvertCandidateModal 
                isOpen={isConvertModalOpen}
                onClose={() => !convertMutation.isPending && setIsConvertModalOpen(false)}
                onSubmit={(pw, managerId) => convertMutation.mutate({ pw, manager_id: managerId })}
                isPending={convertMutation.isPending}
            />

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div className="xl:col-span-2 space-y-8">
                    <DetailSection title="Applicant Profile">
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            <div><p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">Email</p><p className="font-medium text-slate-100">{candidate.email}</p></div>
                            <div><p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">Phone</p><p className="font-medium text-slate-100">{candidate.phone}</p></div>
                            <div><p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">Location</p><p className="font-medium text-slate-100">{candidate.city}, {candidate.state}</p></div>
                            <div><p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">Source</p><p className="font-medium text-slate-100">{candidate.source || 'WEBSITE'}</p></div>
                            <div><p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">Experience</p><p className="font-medium text-slate-100">{candidate.years_experience ? `${candidate.years_experience} Yrs` : 'N/A'}</p></div>
                            <div><p className="text-[12px] font-medium text-slate-500 tracking-wide mb-1">Current Agency</p><p className="font-medium text-slate-100">{candidate.current_agency || 'Unknown'}</p></div>
                        </div>
                    </DetailSection>

                    <DetailSection title="Ownership & Control">
                        <div className="flex items-center gap-4">
                            <div className="flex-1">
                                <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Assign To Recruiter</label>
                                <select 
                                    className="w-full max-w-xs border border-slate-700 rounded-md p-2 text-sm bg-slate-900"
                                    value={candidate.assigned_recruiter_id || ''}
                                    onChange={e => assignMutation.mutate(e.target.value || null)}
                                    disabled={!isLeadership || assignMutation.isPending}
                                >
                                    <option value="">-- Unassigned --</option>
                                    {recruiters.map((r: any) => (
                                        <option key={r.id} value={r.id}>{r.first_name} {r.last_name} ({r.role})</option>
                                    ))}
                                </select>
                            </div>
                            {user?.role === 'RECRUITER' && !candidate.assigned_recruiter_id && (
                                <button 
                                    onClick={() => assignMutation.mutate(user.id)}
                                    disabled={assignMutation.isPending}
                                    className="mt-5 px-4 py-2 bg-slate-900 text-white font-medium rounded-md text-sm hover:bg-slate-800/40 transition"
                                >
                                    Claim Candidate
                                </button>
                            )}
                        </div>
                    </DetailSection>


                    {candidate.notes && (
                        <DetailSection title="Initial Applicant Context">
                            <p className="text-slate-300 whitespace-pre-wrap leading-relaxed">{candidate.notes}</p>
                        </DetailSection>
                    )}
                </div>

                <div className="space-y-6">
                    <DetailSection title="Activity Timeline">
                        <div className="-mx-5 -my-5 p-4 bg-slate-800/50">
                            <ActivityTimeline logs={mappedLogs} />
                        </div>
                    </DetailSection>
                    <NotesPanel entityType="RECRUITING_CANDIDATE" entityId={candidate.id} />
                    <TasksPanel entityType="RECRUITING_CANDIDATE" entityId={candidate.id} />
                </div>
            </div>
        </div>
    );
}
