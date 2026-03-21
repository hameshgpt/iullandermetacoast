'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DetailSection, DetailField } from '@/components/ui/detail-section';
import { NotesPanel } from '@/components/ui/notes-panel';
import { TasksPanel } from '@/components/ui/tasks-panel';
import { DocumentsPanel } from '@/components/ui/documents-panel';
import { SidePanel } from '@/components/ui/side-panel';
import { ApplicationForm } from '@/components/applications/application-form';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Pencil, User, FileText } from 'lucide-react';

export default function ApplicationDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const appId = params.id;
    const [isEditOpen, setIsEditOpen] = React.useState(false);

    const { data: appModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.applications.detail(appId),
        queryFn: () => apiClient<any>(`/api/applications/${appId}`)
    });

    if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const application = appModel?.data;
    if (!application) return <ErrorState message="Application payload empty" />;

    return (
        <div className="w-full space-y-6">
            <EntityHeader 
                title={
                    <div className="flex items-center gap-3">
                        <FileText className="h-6 w-6 text-slate-400" />
                        <span>Application: {application.product_type.replace('_', ' ')}</span>
                    </div>
                }
                subtitle={`Owned by Client ID: ${application.client_id}`}
                backHref="/applications"
                backLabel="Back to Workflow"
                badge={
                    <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full uppercase tracking-wider ${application.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'}`}>
                            {application.status}
                        </span>
                        {application.referred_to_underwriting && (
                            <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-purple-100 text-purple-700 rounded-md border border-purple-200 shadow-sm">
                                Underwriting Active
                            </span>
                        )}
                    </div>
                }
                actions={
                    <>
                        <Link
                            href={`/clients/${application.client_id}`}
                            className="inline-flex items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 transition-colors"
                        >
                            <User className="mr-1.5 h-4 w-4 text-slate-400" />
                            View Client
                        </Link>
                        <button 
                            onClick={() => setIsEditOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm ring-1 ring-inset ring-blue-600 hover:bg-blue-500 transition-colors"
                        >
                            <Pencil className="mr-1.5 h-4 w-4 text-white" />
                            Edit / UW Referral
                        </button>
                    </>
                }
            />

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                <div className="xl:col-span-2 space-y-6">
                    <DetailSection title="Financial & Product Parameters">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                            <DetailField label="Product Type" value={application.product_type.replace('_', ' ')} />
                            <DetailField label="Face Amount" value={<span className="font-semibold text-slate-900">${Number(application.face_amount || 0).toLocaleString()}</span>} />
                            <DetailField label="Prepared Premium" value={<span className="text-slate-700">${Number(application.premium_amount || 0).toLocaleString()}</span>} />
                            
                            <DetailField label="Submission Date" value={application.submitted_at ? new Date(application.submitted_at).toLocaleDateString() : <span className="text-slate-400 italic">Not Submitted</span>} />
                            <DetailField label="UW Trigger Date" value={application.referred_to_underwriting_at ? new Date(application.referred_to_underwriting_at).toLocaleString() : <span className="text-slate-400 italic">Never</span>} />
                        </div>
                    </DetailSection>

                    {/* Operational Array Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <TasksPanel entityType="APPLICATION" entityId={application.id} />
                        <DocumentsPanel entityType="APPLICATION" entityId={application.id} />
                    </div>
                </div>

                {/* Right Timeline Interaction Vertical Spine */}
                <div className="space-y-6">
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-5">
                        <h3 className="text-sm font-bold text-purple-900 mb-2 uppercase tracking-wide">Underwriting Protocol</h3>
                        <p className="text-xs text-purple-700 mb-4 leading-relaxed">
                            Underwriting referrals automatically flag system tasks and isolate review bounds. To initiate or toggle underwriting, click <strong>Edit</strong> and toggle the UW box.
                        </p>
                        {application.referred_to_underwriting ? (
                            <div className="px-3 py-2 bg-purple-100 text-purple-800 rounded text-xs font-semibold text-center border border-purple-200">
                                Currently in UW Review Pipeline
                            </div>
                        ) : (
                            <div className="px-3 py-2 bg-white text-slate-500 rounded text-xs font-medium text-center border border-slate-200">
                                Standard Processing Tier
                            </div>
                        )}
                    </div>

                    <NotesPanel entityType="APPLICATION" entityId={application.id} />
                </div>

            </div>

            <SidePanel 
                isOpen={isEditOpen} 
                onClose={() => setIsEditOpen(false)} 
                title="Edit Application Parameters"
            >
                <ApplicationForm 
                    initialData={application}
                    onSuccess={() => {
                        setIsEditOpen(false);
                        queryClient.invalidateQueries({ queryKey: queryKeys.applications.detail(appId) });
                    }} 
                    onCancel={() => setIsEditOpen(false)} 
                />
            </SidePanel>
        </div>
    );
}
