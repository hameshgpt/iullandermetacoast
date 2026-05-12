import { CaseListClient } from '@/components/cases/CaseListClient';

export default function AgencyCasesPage() {
    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Agency Case Pipeline</h1>
                <p className="text-muted-foreground mt-2">
                    Portfolio overview of all cases within your agency structure.
                </p>
            </div>
            
            <CaseListClient apiPath="/api/agency/cases" basePath="/agency/cases" />
        </div>
    );
}
