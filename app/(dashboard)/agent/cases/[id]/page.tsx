import { CaseDetailClient } from '@/components/cases/CaseDetailClient';

export default function AgentCaseDetailPage({ params }: { params: { id: string } }) {
    return (
        <div className="p-6">
            <CaseDetailClient 
                apiPath={`/api/agent/cases/${params.id}`} 
                applicationId={params.id} 
                isAgentOrManager={true} 
            />
        </div>
    );
}
