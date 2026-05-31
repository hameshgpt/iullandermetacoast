'use client';

import { CaseActionFlags } from './CaseActionFlags';

export function CaseStatusBlock({ caseData }: { caseData: any }) {
    if (!caseData) return null;

    return (
        <div className="mb-6 border border-slate-800 rounded-xl shadow-xl bg-slate-900 overflow-hidden">
            <div className="bg-slate-800 border-b p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">
                            {caseData.client_first_name} {caseData.client_last_name}
                        </h2>
                        <div className="text-sm text-muted-foreground mt-1">
                            {caseData.carrier_name || 'Carrier TBD'} • {caseData.product_type} • ID: {caseData.id.split('-')[0]}
                        </div>
                    </div>
                    <CaseActionFlags 
                        needsAgentAction={caseData.needs_agent_action} 
                        needsOpsAction={caseData.needs_ops_action} 
                        openRequirementsCount={caseData.requirements?.filter((r: any) => r.status === 'OPEN').length || 0} 
                    />
                </div>
            </div>
            <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div>
                        <div className="text-sm text-muted-foreground mb-1">Carrier Status</div>
                        <div className="font-semibold text-lg">{caseData.carrier_status_normalized || 'PENDING'}</div>
                    </div>
                    <div>
                        <div className="text-sm text-muted-foreground mb-1">Financial Detail</div>
                        <div className="font-medium">
                            ${parseFloat(caseData.annual_premium || '0').toLocaleString()} • {caseData.payment_timing?.replace('_', ' ')}
                        </div>
                    </div>
                    <div>
                        <div className="text-sm text-muted-foreground mb-1">Agent</div>
                        <div className="font-medium">{caseData.agent_first_name} {caseData.agent_last_name}</div>
                    </div>
                    <div>
                        <div className="text-sm text-muted-foreground mb-1">Latest Update</div>
                        <div className="font-medium text-sm">
                            {caseData.carrier_updates?.[0] ? (
                                <>
                                    <span className="block truncate" title={caseData.carrier_updates[0].summary}>{caseData.carrier_updates[0].summary}</span>
                                    <span className="text-xs text-muted-foreground">{new Date(caseData.carrier_updates[0].created_at).toLocaleDateString()}</span>
                                </>
                            ) : (
                                <span className="text-muted-foreground">No recent updates</span>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
