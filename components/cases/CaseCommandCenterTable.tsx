'use client';

import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';
import { CaseActionFlags } from './CaseActionFlags';

export function CaseCommandCenterTable({ cases, basePath }: { cases: any[], basePath: string }) {
    const router = useRouter();

    if (!cases || cases.length === 0) {
        return (
            <div className="text-center p-8 text-muted-foreground border rounded-lg bg-slate-800">
                No cases match your current filters.
            </div>
        );
    }

    return (
        <div className="border rounded-md overflow-hidden bg-slate-900 overflow-x-auto">
            <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 bg-slate-800 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Client</th>
                        <th className="px-4 py-3 font-medium">Carrier / Product</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Action Required</th>
                        <th className="px-4 py-3 font-medium">Last Update</th>
                        <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {cases.map((c: any) => (
                        <tr key={c.id} className="cursor-pointer hover:bg-slate-800/40" onClick={() => router.push(`${basePath}/${c.id}`)}>
                            <td className="px-4 py-3">
                                <div className="font-medium">{c.client_first_name} {c.client_last_name}</div>
                                <div className="text-xs text-muted-foreground">Agent: {c.agent_first_name} {c.agent_last_name}</div>
                            </td>
                            <td className="px-4 py-3">
                                <div>{c.carrier_name || 'TBD'}</div>
                                <div className="text-xs text-muted-foreground">{c.product_type}</div>
                            </td>
                            <td className="px-4 py-3">
                                <Badge variant="info">{c.carrier_status_normalized || c.status}</Badge>
                            </td>
                            <td className="px-4 py-3">
                                <CaseActionFlags 
                                    needsAgentAction={c.needs_agent_action} 
                                    needsOpsAction={c.needs_ops_action} 
                                    openRequirementsCount={parseInt(c.open_requirements_count || '0', 10)} 
                                />
                            </td>
                            <td className="px-4 py-3">
                                <div className="text-sm">
                                    {c.latest_carrier_update ? (
                                        <span className="truncate max-w-[200px] block" title={c.latest_carrier_update.summary}>
                                            {c.latest_carrier_update.summary}
                                        </span>
                                    ) : (
                                        <span className="text-muted-foreground">No recent updates</span>
                                    )}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {c.latest_carrier_update ? new Date(c.latest_carrier_update.created_at).toLocaleDateString() : ''}
                                </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                                <button className="text-sm font-medium text-slate-100 bg-slate-900 border border-slate-800 hover:bg-slate-100 hover:text-slate-100 h-8 px-3 rounded-md">View</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
