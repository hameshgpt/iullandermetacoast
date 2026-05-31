'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CaseStatusBlock } from './CaseStatusBlock';
import { RequirementsPanel } from '@/components/operations/RequirementsPanel';
import { CarrierUpdatesPanel } from '@/components/operations/CarrierUpdatesPanel';
import { CommunicationPanel } from '@/components/communications/CommunicationPanel';
import { DocumentPanel } from '@/components/documents/DocumentPanel';
import { TasksPanel } from '@/components/ui/tasks-panel';

export function CaseDetailClient({ apiPath, applicationId, isAgentOrManager = false }: { apiPath: string, applicationId: string, isAgentOrManager?: boolean }) {
    const [caseData, setCaseData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`${apiPath}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) setCaseData(data.data);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, [apiPath]);

    if (loading) {
        return (
            <div className="flex justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (!caseData) {
        return (
            <div className="text-center p-12 border rounded bg-slate-800 text-slate-500">
                Case not found or you do not have permission to view it.
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-[1400px] mx-auto">
            <CaseStatusBlock caseData={caseData} />

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2 space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <RequirementsPanel applicationId={applicationId} isAgentOrManager={isAgentOrManager} />
                        <CarrierUpdatesPanel applicationId={applicationId} />
                    </div>
                    
                    <div className="h-[600px]">
                        <CommunicationPanel entityType="APPLICATION" entityId={applicationId} entityData={caseData} />
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="h-[400px]">
                        <DocumentPanel entityType="APPLICATION" entityId={applicationId} />
                    </div>
                    <div className="h-[400px]">
                        <TasksPanel entityType="APPLICATION" entityId={applicationId} />
                    </div>
                </div>
            </div>
        </div>
    );
}
