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
import { CommunicationPanel } from '@/components/communications/CommunicationPanel';
import { CarrierUpdatesPanel } from '@/components/operations/CarrierUpdatesPanel';
import { RequirementsPanel } from '@/components/operations/RequirementsPanel';
import { SidePanel } from '@/components/ui/side-panel';
import { ApplicationForm } from '@/components/applications/application-form';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';
import { Pencil, User, FileText } from 'lucide-react';
import { useUser } from '@/hooks/use-user';
import { getApplicationDisplayStatus, getApplicationDisplayBadgeVariant } from '@/lib/utils/application-status';

export default function ApplicationDetailPage({ params }: { params: { id: string } }) {
    const queryClient = useQueryClient();
    const appId = params.id;
    const [isEditOpen, setIsEditOpen] = React.useState(false);

    const { data: user } = useUser();
    const isOperationalRole = user?.role === 'ADMIN' || user?.role === 'MANAGER';

    const { data: appModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.applications.detail(appId),
        queryFn: () => apiClient<any>(`/api/applications/${appId}`)
    });

    const { data: carriersPayload } = useQuery({
        queryKey: ['public-carriers'],
        queryFn: () => apiClient<any>('/api/carriers-list')
    });
    const carriers = carriersPayload?.data || [];

    if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const application = appModel?.data;
    if (!application) return <ErrorState message="Application payload empty" />;

    const previousCarrierName = application.previous_carrier_id ? carriers.find((c: any) => c.id === application.previous_carrier_id)?.name : null;
    const isOtherSelected = previousCarrierName === 'Other';
    const displayCarrier = isOtherSelected && application.previous_carrier_raw ? `Other (${application.previous_carrier_raw})` : previousCarrierName;

    return (
        <div className="w-full space-y-6">
            <EntityHeader 
                title={
                    <div className="flex items-center gap-3">
                        <FileText className="h-6 w-6 text-slate-500" />
                        <span>Application: {application.product_type.replace('_', ' ')}</span>
                    </div>
                }
                subtitle={`Owned by Client ID: ${application.client_id}`}
                backHref="/applications"
                backLabel="Back to Workflow"
                badge={
                    <div className="flex items-center gap-2">
                        {(() => {
                            const displayStatus = getApplicationDisplayStatus(application);
                            const badgeVariant = getApplicationDisplayBadgeVariant(application);
                            
                            const badgeClass =
                                badgeVariant === 'active'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : badgeVariant === 'issue'
                                    ? 'bg-rose-100 text-rose-800'
                                    : badgeVariant === 'info'
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-amber-100 text-amber-800';
                            
                            return (
                                <span className={`px-2.5 py-1 text-xs font-semibold rounded-full uppercase tracking-wider ${badgeClass}`}>
                                    {displayStatus}
                                </span>
                            );
                        })()}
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
                            className="inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 shadow-xl ring-1 ring-inset ring-slate-600 hover:bg-slate-800/40 hover:text-brand-navy transition-colors transform duration-200"
                        >
                            <User className="mr-1.5 h-4 w-4 text-slate-500" />
                            View Client
                        </Link>
                        <button 
                            onClick={() => setIsEditOpen(true)}
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2 text-sm font-semibold text-white shadow-sm ring-1 ring-inset ring-brand-navy hover:bg-brand-slate transition-colors transform duration-200"
                        >
                            <Pencil className="mr-1.5 h-4 w-4 text-white" />
                            Edit / UW Referral
                        </button>
                    </>
                }
            />

            <div className="max-w-5xl mx-auto space-y-6">
                
                <DetailSection title="Financial & Product Parameters">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                        <DetailField label="Product Type" value={application.product_type.replace('_', ' ')} />
                        <DetailField label="Face Amount" value={<span className="font-semibold text-slate-100">${Number(application.face_amount || 0).toLocaleString()}</span>} />
                        <DetailField label="Premium Structure" value={
                            <div className="flex flex-col space-y-0.5 mt-0.5">
                                <span className="font-bold text-emerald-700 leading-none">${Number(application.monthly_premium || 0).toLocaleString()}<span className="text-xs font-medium text-emerald-600/70 ml-0.5">/mo</span></span>
                                <span className="text-[11px] font-semibold text-slate-400 leading-none">${Number(application.annual_premium || 0).toLocaleString()}<span className="text-[9px] font-medium text-slate-500 ml-0.5">/yr</span></span>
                            </div>
                        } />
                        
                        <DetailField label="Submission Date" value={application.submission_date ? new Date(application.submission_date).toLocaleDateString() : <span className="text-slate-500 italic">Not Submitted</span>} />
                        <DetailField label="UW Trigger Date" value={application.referred_to_underwriting_at ? new Date(application.referred_to_underwriting_at).toLocaleString() : <span className="text-slate-500 italic">Never</span>} />
                    </div>
                </DetailSection>

                {/* Carrier Derived Block */}
                {(application.last_carrier_summary || application.carrier_status_normalized) && (
                    <div className="bg-slate-900 border border-brand-navy/20 rounded-md overflow-hidden shadow-xl">
                        <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                            <h3 className="text-sm font-bold text-brand-navy flex items-center gap-2">
                                Latest Carrier Status 
                                {application.needs_agent_action && <span className="bg-rose-100 text-rose-700 text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded animate-pulse">Action Required</span>}
                            </h3>
                            <span className="text-xs text-slate-400">Updated: {new Date(application.last_carrier_update_at).toLocaleString()}</span>
                        </div>
                        <div className="p-5 flex flex-col sm:flex-row gap-4 sm:items-center">
                            {application.carrier_status_normalized && (
                                <div className="shrink-0 bg-indigo-50 border border-indigo-100 rounded px-3 py-2 text-indigo-800 font-bold text-sm tracking-wider uppercase">
                                    {application.carrier_status_normalized.replace(/_/g, ' ')}
                                </div>
                            )}
                            <div className="flex-1 text-sm text-slate-300 italic border-l-2 border-indigo-200 pl-4 py-1">
                                &quot;{application.last_carrier_summary}&quot;
                            </div>
                        </div>
                    </div>
                )}

                {displayCarrier && (
                    <div className="bg-slate-900 border border-brand-navy/20 rounded-md overflow-hidden shadow-xl">
                        <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                            <h3 className="text-sm font-bold text-brand-navy">Coverage Replacement Analysis</h3>
                            <span className="text-[10px] uppercase font-bold tracking-widest text-brand-navy/60 bg-brand-navy/5 px-2 py-0.5 rounded">Context Only</span>
                        </div>
                        <div className="p-5 grid grid-cols-2 gap-8 relative bg-slate-800/30">
                            <div className="absolute left-1/2 top-4 bottom-4 w-px bg-slate-700 -translate-x-1/2"></div>
                            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-800 border border-slate-700 px-2 py-1 flex items-center justify-center text-[10px] font-black tracking-widest text-slate-500 z-10">VS</div>
                            
                            <div className="space-y-4 pr-2">
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-700 pb-2">Prior Coverage</div>
                                <DetailField label="Carrier" value={<span className="font-medium text-slate-300">{displayCarrier}</span>} />
                                <DetailField label="Face Amount" value={`$${Number(application.existing_face_amount || 0).toLocaleString()}`} />
                                <DetailField label="Premium Estimate" value={
                                    <div className="flex flex-col space-y-0.5">
                                        <span className="font-semibold text-slate-300">${Number(application.existing_monthly_premium || 0).toLocaleString()}<span className="text-xs font-normal text-slate-400 ml-0.5">/mo</span></span>
                                        <span className="text-[10px] text-slate-500">${Number(application.existing_annual_premium || 0).toLocaleString()}/yr</span>
                                    </div>
                                } />
                            </div>
                            <div className="space-y-4 pl-2">
                                <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 border-b border-slate-700 pb-2">Proposed Upgrade</div>
                                <DetailField label="Product" value={<span className="font-semibold text-emerald-700">{application.product_type.replace('_', ' ')}</span>} />
                                <DetailField label="Face Amount" value={<span className="font-semibold text-emerald-700">${Number(application.face_amount || 0).toLocaleString()}</span>} />
                                <DetailField label="Premium Structure" value={
                                    <div className="flex flex-col space-y-0.5">
                                        <span className="font-bold text-emerald-700">${Number(application.monthly_premium || 0).toLocaleString()}<span className="text-xs font-medium text-emerald-600/70 ml-0.5">/mo</span></span>
                                        <span className="text-[10px] font-semibold text-slate-400">${Number(application.annual_premium || 0).toLocaleString()}/yr</span>
                                    </div>
                                } />
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-slate-800 border border-slate-800 rounded-md p-4">
                    <div className="flex-1">
                        <h3 className="text-xs font-bold text-brand-navy uppercase tracking-widest mb-1 flex items-center gap-2">
                            Underwriting Protocol
                            {application.referred_to_underwriting && (
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse"></span>
                            )}
                        </h3>
                        <p className="text-xs text-slate-400 font-medium">Controls strict processing boundaries. <span className="font-semibold text-brand-navy cursor-pointer hover:underline" onClick={() => setIsEditOpen(true)}>Edit variables</span> to adjust queue status.</p>
                    </div>
                    <div className="shrink-0">
                        {application.referred_to_underwriting ? (
                            <span className="inline-block w-full sm:w-auto text-center px-4 py-2 bg-purple-50 text-purple-700 rounded text-xs font-bold uppercase tracking-widest border border-purple-200 shadow-sm">
                                UW Review Pipeline
                            </span>
                        ) : (
                            <span className="inline-block w-full sm:w-auto text-center px-4 py-2 bg-slate-900 text-slate-400 rounded text-xs font-bold uppercase tracking-widest border border-slate-800">
                                Standard Processing
                            </span>
                        )}
                    </div>
                </div>

                {isOperationalRole ? (
                    <div className="mt-12 pt-8 border-t border-slate-800">
                        <h2 className="text-sm font-bold text-slate-100 mb-6 uppercase tracking-wider">Internal Activity</h2>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start mb-6">
                            <RequirementsPanel applicationId={application.id} isAgentOrManager={false} />
                            <CarrierUpdatesPanel applicationId={application.id} />
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                            <CommunicationPanel entityType="APPLICATION" entityId={application.id} entityData={application} />
                            <NotesPanel entityType="APPLICATION" entityId={application.id} />
                            <TasksPanel entityType="APPLICATION" entityId={application.id} />
                            <DocumentsPanel entityType="APPLICATION" entityId={application.id} />
                        </div>
                    </div>
                ) : (
                    <div className="mt-12 pt-8 border-t border-slate-800">
                        <h2 className="text-sm font-bold text-slate-100 mb-6 uppercase tracking-wider">Application Tracking</h2>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                            <RequirementsPanel applicationId={application.id} isAgentOrManager={true} />
                            <CarrierUpdatesPanel applicationId={application.id} />
                            <CommunicationPanel entityType="APPLICATION" entityId={application.id} entityData={application} />
                            <DocumentsPanel entityType="APPLICATION" entityId={application.id} />
                        </div>
                    </div>
                )}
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
