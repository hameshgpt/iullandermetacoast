'use client';

import { Badge } from '@/components/ui/badge';

export function CaseActionFlags({ 
    needsAgentAction, 
    needsOpsAction, 
    openRequirementsCount 
}: { 
    needsAgentAction: boolean; 
    needsOpsAction: boolean; 
    openRequirementsCount: number;
}) {
    return (
        <div className="flex flex-wrap gap-2">
            {needsAgentAction && (
                <Badge variant="issue" className="bg-rose-500 text-white hover:bg-rose-600 border-transparent">
                    Needs Action
                </Badge>
            )}
            {needsOpsAction && (
                <Badge variant="review" className="bg-amber-500/10 text-amber-600 hover:bg-amber-500/20">
                    Ops Review
                </Badge>
            )}
            {openRequirementsCount > 0 && (
                <Badge variant="review" className="border-amber-500 text-amber-600">
                    {openRequirementsCount} Open Req{openRequirementsCount > 1 ? 's' : ''}
                </Badge>
            )}
            {!needsAgentAction && !needsOpsAction && openRequirementsCount === 0 && (
                <Badge variant="neutral" className="bg-slate-100 text-slate-500">
                    On Track
                </Badge>
            )}
        </div>
    );
}
