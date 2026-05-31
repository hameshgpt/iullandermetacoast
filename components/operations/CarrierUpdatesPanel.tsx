'use client';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export function CarrierUpdatesPanel({ applicationId }: { applicationId: string }) {
    const { data: payload, isLoading } = useQuery({
        queryKey: ['carrier-updates', applicationId],
        queryFn: () => apiClient<any>(`/api/operations/cases/${applicationId}/carrier-updates`)
    });

    const updates = payload?.data || [];

    return (
        <div className="bg-slate-900 border border-slate-800 rounded-md shadow-xl h-full flex flex-col">
            <div className="px-4 py-3 border-b border-slate-800 bg-slate-800 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-bold text-slate-200">Carrier Updates</h3>
                <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full">{updates.length}</span>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
                {isLoading ? (
                    <div className="text-center text-sm text-slate-400 py-4">Loading updates...</div>
                ) : updates.length === 0 ? (
                    <div className="text-center text-sm text-slate-500 py-8 italic border-2 border-dashed border-slate-800 rounded">
                        No carrier updates recorded.
                    </div>
                ) : (
                    updates.map((update: any) => (
                        <div key={update.id} className="border border-slate-800 rounded-md p-3 relative group hover:border-slate-700 transition-colors bg-slate-800">
                            <div className="flex justify-between items-start mb-2">
                                <span className="font-bold text-sm text-slate-200">{update.normalized_event_type.replace(/_/g, ' ')}</span>
                                <span className="text-xs text-slate-400 font-mono">{new Date(update.created_at).toLocaleDateString()}</span>
                            </div>
                            <p className="text-sm text-slate-300 mb-1">{update.summary}</p>
                            {update.details && (
                                <p className="text-xs text-slate-500 mt-2 bg-slate-900 p-2 rounded border border-slate-800 whitespace-pre-wrap">
                                    {update.details}
                                </p>
                            )}
                            <div className="mt-2 flex gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-200/50 px-1.5 py-0.5 rounded">
                                    via {update.source_type}
                                </span>
                                <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                    update.applied_state === 'APPLIED' ? 'bg-green-100 text-green-700' : 
                                    update.applied_state === 'PENDING' ? 'bg-yellow-100 text-yellow-700' : 
                                    'bg-slate-700 text-slate-400'
                                }`}>
                                    {update.applied_state}
                                </span>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
