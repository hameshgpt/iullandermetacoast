'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DetailSection, DetailField } from '@/components/ui/detail-section';
import { NotesPanel } from '@/components/ui/notes-panel';
import { TasksPanel } from '@/components/ui/tasks-panel';
import { DocumentsPanel } from '@/components/ui/documents-panel';
import { ContactAttemptsPanel } from '@/components/ui/contact-attempts-panel';
import { CommunicationPanel } from '@/components/communications/CommunicationPanel';
import { SidePanel } from '@/components/ui/side-panel';
import { LeadForm } from '@/components/leads/lead-form';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Pencil, ArrowRightCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LeadDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const leadId = params.id;
    const [isEditOpen, setIsEditOpen] = React.useState(false);

    const { data: leadModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.leads.detail(leadId),
        queryFn: () => apiClient<any>(`/api/leads/${leadId}`)
    });

    // Mock optimistic conversion trigger mirroring native backend strict loops perfectly
    const conversionMutation = useMutation({
        mutationFn: () => apiClient<any>('/api/clients', {
            method: 'POST',
            body: JSON.stringify({ 
                source_lead_id: leadId,
                first_name: lead.first_name,
                last_name: lead.last_name,
                email: lead.email,
                phone: lead.phone,
                state: lead.state
            })
        }),
        onSuccess: (res) => {
            toast.success('Client created successfully.');
            queryClient.invalidateQueries({ queryKey: queryKeys.leads.detail(leadId) });
            router.push(`/clients/${res.data.id}`);
        },
        onError: (err: any) => {
            toast.error(err.message || 'Failed to create client. Please try again.');
        }
    });

    if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const lead = leadModel?.data;
    if (!lead) return <ErrorState message="Lead payload empty" />;

    return (
        <div className="w-full space-y-6">
            <EntityHeader 
                title={`${lead.first_name} ${lead.last_name}`}
                subtitle="Primary Intake Profile"
                backHref="/leads"
                backLabel="Back to Leads"
                badge={
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${lead.status === 'CONVERTED' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                        {lead.status}
                    </span>
                }
                actions={
                    <>
                        <button 
                            onClick={() => setIsEditOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-600 hover:bg-slate-800/40 transition-colors"
                        >
                            <Pencil className="mr-1.5 h-4 w-4 text-slate-500" />
                            Edit
                        </button>
                        {lead.status !== 'CONVERTED' && lead.status !== 'DISQUALIFIED' && (
                            <button 
                                onClick={() => conversionMutation.mutate()}
                                disabled={conversionMutation.isPending}
                                className="inline-flex items-center justify-center rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                            >
                                {conversionMutation.isPending ? <LoadingSpinner size="sm" className="mr-1" /> : <ArrowRightCircle className="mr-1.5 h-4 w-4" />}
                                Convert to Client
                            </button>
                        )}
                    </>
                }
            />

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                {/* Core Properties Panel Grid Sequence */}
                <div className="xl:col-span-2 space-y-6">
                    <DetailSection title="Lead Properties">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                            <DetailField label="First Name" value={lead.first_name} />
                            <DetailField label="Last Name" value={lead.last_name} />
                            <DetailField label="Email Address" value={lead.email} />
                            <DetailField label="Phone Number" value={lead.phone} />
                            <DetailField label="Location State" value={lead.state?.toUpperCase()} />
                            <DetailField label="DOB" value={lead.date_of_birth ? new Date(lead.date_of_birth).toLocaleDateString() : null} />
                        </div>
                    </DetailSection>

                    <DetailSection title="System Information">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                            <DetailField label="Lead ID" value={<span className="font-mono text-xs">{lead.id}</span>} />
                            <DetailField label="Assigned Agent" value={lead.assigned_agent_id ? <span className="font-mono text-xs">{lead.assigned_agent_id}</span> : 'Unassigned Pool'} />
                            <DetailField label="Created At" value={new Date(lead.created_at).toLocaleString()} />
                        </div>
                    </DetailSection>
                    
                    {/* Operational Array Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <TasksPanel entityType="LEAD" entityId={lead.id} />
                        <DocumentsPanel entityType="LEAD" entityId={lead.id} />
                    </div>
                </div>

                {/* Right Timeline Interaction Vertical Spine */}
                <div className="space-y-6">
                    <CommunicationPanel entityType="LEAD" entityId={lead.id} entityData={lead} />
                    <ContactAttemptsPanel entityType="lead_id" entityId={lead.id} />
                    <NotesPanel entityType="LEAD" entityId={lead.id} />
                </div>

            </div>

            <SidePanel 
                isOpen={isEditOpen} 
                onClose={() => setIsEditOpen(false)} 
                title="Edit Lead Properties"
            >
                <LeadForm 
                    initialData={lead}
                    onSuccess={() => {
                        setIsEditOpen(false);
                        queryClient.invalidateQueries({ queryKey: queryKeys.leads.detail(leadId) });
                    }} 
                    onCancel={() => setIsEditOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
