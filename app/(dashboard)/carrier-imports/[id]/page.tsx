'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { EntityHeader } from '@/components/ui/entity-header';
import { DetailSection, DetailField } from '@/components/ui/detail-section';
import { ReconciliationTable } from '@/components/carrier-imports/reconciliation-table';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';

export default function ImportDetailPage({ params }: { params: { id: string } }) {
    const jobId = params.id;

    const { data: jobModel, isLoading, isError, error } = useQuery({
        queryKey: queryKeys.carrierImports.detail(jobId),
        queryFn: () => apiClient<any>(`/api/carrier-imports/${jobId}`)
    });

    if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><LoadingSpinner size="lg" /></div>;
    if (isError) return <ErrorState message={error.message} />;

    const job = jobModel?.data;
    if (!job) return <ErrorState message="Job payload empty" />;

    return (
        <div className="w-full space-y-6">
            <EntityHeader 
                title={`Reconciliation File: ${job.file_name}`}
                subtitle="Job Details & Operational Matching"
                backHref="/carrier-imports"
                backLabel="Back to Imports"
                badge={
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                        job.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' :
                        job.status === 'FAILED' ? 'bg-red-100 text-red-800' :
                        'bg-amber-100 text-amber-800'
                    }`}>
                        {job.status}
                    </span>
                }
            />

            <DetailSection title="Job Metadata">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-4">
                    <DetailField label="Job Reference" value={<span className="font-mono text-xs text-slate-400">{job.id}</span>} />
                    <DetailField label="Carrier" value={job.carrier} />
                    <DetailField label="Uploader" value={job.uploaded_by_name || job.uploaded_by} />
                    <DetailField label="Upload Time" value={new Date(job.created_at).toLocaleString()} />
                </div>
            </DetailSection>

            <div className="mt-8">
                <h3 className="text-lg font-semibold text-slate-100 mb-4">Row Analysis & Operations Match</h3>
                {job.rows ? (
                    <ReconciliationTable jobId={job.id} rows={job.rows} />
                ) : (
                    <div className="text-center p-8 bg-slate-800 border border-slate-800 rounded-lg text-slate-400 italic">
                        No sub-rows identified or returned by backend matrix.
                    </div>
                )}
            </div>
        </div>
    );
}
