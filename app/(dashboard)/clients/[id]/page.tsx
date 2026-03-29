'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DetailSection, DetailField } from '@/components/ui/detail-section';
import { NotesPanel } from '@/components/ui/notes-panel';
import { TasksPanel } from '@/components/ui/tasks-panel';
import { DocumentsPanel } from '@/components/ui/documents-panel';
import { ContactAttemptsPanel } from '@/components/ui/contact-attempts-panel';
import { SidePanel } from '@/components/ui/side-panel';
import { ClientForm } from '@/components/clients/client-form';
import { PoliciesPanel } from '@/components/clients/policies-panel';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Pencil, FileText } from 'lucide-react';
import Link from 'next/link';
import { useUser } from '@/hooks/use-user';

export default function ClientDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const clientId = params.id;
    const [isEditOpen, setIsEditOpen] = React.useState(false);
    
    const { data: user } = useUser();
    const isOperationalRole = user?.role === 'ADMIN' || user?.role === 'MANAGER';

    const { data: clientModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.clients.detail(clientId),
        queryFn: () => apiClient<any>(`/api/clients/${clientId}`)
    });

    if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const clientData = clientModel?.data;
    if (!clientData) return <ErrorState message="Client payload empty" />;

    return (
        <div className="w-full space-y-6">
            <EntityHeader 
                title={`${clientData.first_name} ${clientData.last_name}`}
                subtitle="Client Profile Overview"
                backHref="/clients"
                backLabel="Back to Clients"
                badge={
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${clientData.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'}`}>
                        {clientData.status}
                    </span>
                }
                actions={
                    <>
                        <Link 
                            href={`/applications/new?clientId=${clientId}`}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors border border-brand-slate transform duration-200 hover:shadow-md active:scale-[0.98]"
                        >
                            <FileText className="mr-1.5 h-4 w-4" />
                            Create Application
                        </Link>
                        <button 
                            onClick={() => setIsEditOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 transition-colors"
                        >
                            <Pencil className="mr-1.5 h-4 w-4 text-slate-400" />
                            Edit
                        </button>
                    </>
                }
            />

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                <div className={`space-y-6 ${isOperationalRole ? 'xl:col-span-2' : 'xl:col-span-3 max-w-5xl mx-auto'}`}>
                    <DetailSection title="Client Properties">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                            <DetailField label="First Name" value={clientData.first_name} />
                            <DetailField label="Last Name" value={clientData.last_name} />
                            <DetailField label="Email Address" value={clientData.email} />
                            <DetailField label="Phone Number" value={clientData.phone} />
                            <DetailField label="Location State" value={clientData.state?.toUpperCase()} />
                            <DetailField label="DOB" value={clientData.date_of_birth ? new Date(clientData.date_of_birth).toLocaleDateString() : <span className="text-slate-400 italic font-mono text-xs">ENCRYPTED/PENDING</span>} />
                        </div>
                    </DetailSection>

                    {/* Policy Render Spine */}
                    <PoliciesPanel clientId={clientData.id} />

                    {/* Operational Array Row */}
                    {isOperationalRole && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <TasksPanel entityType="CLIENT" entityId={clientData.id} />
                            <DocumentsPanel entityType="CLIENT" entityId={clientData.id} />
                        </div>
                    )}
                </div>

                {/* Right Timeline Interaction Vertical Spine */}
                {isOperationalRole && (
                    <div className="space-y-6">
                        <ContactAttemptsPanel entityType="client_id" entityId={clientData.id} />
                        <NotesPanel entityType="CLIENT" entityId={clientData.id} />
                    </div>
                )}

            </div>

            <SidePanel 
                isOpen={isEditOpen} 
                onClose={() => setIsEditOpen(false)} 
                title="Edit Client Properties"
            >
                <ClientForm 
                    initialData={clientData}
                    onSuccess={() => {
                        setIsEditOpen(false);
                        queryClient.invalidateQueries({ queryKey: queryKeys.clients.detail(clientId) });
                    }} 
                    onCancel={() => setIsEditOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
