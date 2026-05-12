import { CaseListClient } from '@/components/cases/CaseListClient';

export default function AgentCasesPage() {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">My Active Cases</h1>
                <p className="text-muted-foreground mt-2">
                    Command center for your client applications and pending requirements.
                </p>
            </div>
            
            <CaseListClient apiPath="/api/agent/cases" basePath="/agent/cases" />
        </div>
    );
}
