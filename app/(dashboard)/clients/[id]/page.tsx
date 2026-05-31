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
import { CommunicationPanel } from '@/components/communications/CommunicationPanel';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Pencil, FileText } from 'lucide-react';
import Link from 'next/link';
import { useUser } from '@/hooks/use-user';

import { AddPolicyForm } from '@/components/clients/add-policy-form';

export default function ClientDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const clientId = params.id;
    const [isEditOpen, setIsEditOpen] = React.useState(false);
    const [isAddPolicyOpen, setIsAddPolicyOpen] = React.useState(false);
    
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
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${clientData.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-800 text-slate-200'}`}>
                        {clientData.status}
                    </span>
                }
                actions={
                    <>
                        <button 
                            onClick={() => setIsAddPolicyOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-sm ring-1 ring-inset ring-amber-500 hover:bg-amber-600 transition-colors transform duration-200"
                        >
                            <FileText className="mr-1.5 h-4 w-4" />
                            Add New Policy for Client
                        </button>
                        <Link 
                            href={`/applications/new?clientId=${clientId}`}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm ring-1 ring-inset ring-brand-navy hover:bg-brand-slate transition-colors transform duration-200"
                        >
                            <FileText className="mr-1.5 h-4 w-4" />
                            Create Application
                        </Link>
                        <button 
                            onClick={() => setIsEditOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-600 hover:bg-slate-800/40 hover:text-brand-navy transition-colors transform duration-200"
                        >
                            <Pencil className="mr-1.5 h-4 w-4 text-slate-500" />
                            Edit
                        </button>
                    </>
                }
            />

            <div className="max-w-5xl mx-auto space-y-6">
                
                <DetailSection title="Contact Information">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                        <DetailField label="First Name" value={clientData.first_name} />
                        <DetailField label="Last Name" value={clientData.last_name} />
                        <DetailField label="Email Address" value={clientData.email || <span className="text-slate-500 italic text-xs">Not collected</span>} />
                        <DetailField label="Phone Number" value={(() => {
                            const raw = clientData.phone ?? clientData.phone_normalized;
                            if (!raw) return <span className="text-slate-500 italic text-xs">Not collected</span>;
                            let cleaned = raw.replace(/\D/g, '');
                            if (cleaned.length === 11 && cleaned.startsWith('1')) cleaned = cleaned.slice(1);
                            const m = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
                            return m ? `(${m[1]}) ${m[2]}-${m[3]}` : raw;
                        })()} />
                        <DetailField label="Location State" value={clientData.state?.toUpperCase() || <span className="text-slate-500 italic text-xs">Not collected</span>} />
                        <DetailField label="DOB" value={clientData.date_of_birth ? new Date(clientData.date_of_birth).toLocaleDateString() : <span className="text-slate-500 italic font-mono text-xs">ENCRYPTED/PENDING</span>} />
                    </div>
                </DetailSection>

                {(clientData.address_line_1 || clientData.city || clientData.zip) && (
                    <DetailSection title="Address">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                            {clientData.address_line_1 && <DetailField label="Address" value={clientData.address_line_1} />}
                            {clientData.address_line_2 && <DetailField label="Address Line 2" value={clientData.address_line_2} />}
                            {clientData.city && <DetailField label="City" value={clientData.city} />}
                            {clientData.state && <DetailField label="State" value={clientData.state.toUpperCase()} />}
                            {clientData.zip && <DetailField label="ZIP" value={clientData.zip} />}
                        </div>
                    </DetailSection>
                )}

                <DetailSection title="Attribution">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                        <DetailField label="Assigned Agent" value={clientData.agent_name || <span className="text-slate-500 italic text-xs">Unassigned</span>} />
                        <DetailField label="Source" value={clientData.source_lead_id ? 'Lead Conversion' : 'Direct / Import'} />
                        <DetailField label="Client Since" value={clientData.created_at ? new Date(clientData.created_at).toLocaleDateString() : '-'} />
                    </div>
                </DetailSection>

                {/* Data Completeness Indicator */}
                {(() => {
                    const fields = [
                        { name: 'Phone', ok: !!(clientData.phone || clientData.phone_normalized) },
                        { name: 'Email', ok: !!clientData.email },
                        { name: 'State', ok: !!clientData.state },
                        { name: 'Address', ok: !!clientData.address_line_1 },
                        { name: 'DOB', ok: !!(clientData.date_of_birth || clientData.encrypted_dob) }
                    ];
                    const pct = Math.round(fields.filter(f => f.ok).length / fields.length * 100);
                    const missing = fields.filter(f => !f.ok);
                    if (pct === 100) return null;
                    return (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-24 h-2 bg-amber-200 rounded-full overflow-hidden">
                                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="text-xs font-semibold text-amber-700">{pct}%</span>
                                </div>
                                <span className="text-xs font-medium text-amber-600">Profile Completeness</span>
                            </div>
                            <p className="text-xs text-amber-700">
                                Missing: {missing.map(f => f.name).join(', ')}
                                {missing.some(f => ['Email', 'State', 'Address', 'DOB'].includes(f.name)) && (
                                    <span className="text-amber-500"> — These fields were not in the sold sheet import and need manual entry.</span>
                                )}
                            </p>
                        </div>
                    );
                })()}

                <PoliciesPanel clientId={clientData.id} />

                {isOperationalRole && (
                    <div className="mt-12 pt-8 border-t border-slate-800">
                        <h2 className="text-sm font-bold text-slate-100 mb-6 uppercase tracking-wider">Internal Activity</h2>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                            <CommunicationPanel entityType="CLIENT" entityId={clientData.id} entityData={clientData} />
                            <NotesPanel entityType="CLIENT" entityId={clientData.id} />
                            <TasksPanel entityType="CLIENT" entityId={clientData.id} />
                            <DocumentsPanel entityType="CLIENT" entityId={clientData.id} />
                        </div>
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

            <SidePanel 
                isOpen={isAddPolicyOpen} 
                onClose={() => setIsAddPolicyOpen(false)} 
                title="Add New Policy"
            >
                <AddPolicyForm 
                    clientId={clientId}
                    onSuccess={() => setIsAddPolicyOpen(false)} 
                    onCancel={() => setIsAddPolicyOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
