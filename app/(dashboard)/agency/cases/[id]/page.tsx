import { CaseDetailClient } from '@/components/cases/CaseDetailClient';

export default function AgencyCaseDetailPage({ params }: { params: { id: string } }) {
    return (
        <div className="p-6">
            <CaseDetailClient 
                apiPath={`/api/agency/cases/${params.id}`} 
                applicationId={params.id} 
                isAgentOrManager={true} 
            />
        </div>
    );
}
