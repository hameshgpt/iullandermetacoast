'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

export function RequirementsPanel({ applicationId, isAgentOrManager }: { applicationId: string, isAgentOrManager: boolean }) {
    const queryClient = useQueryClient();
    const { data: payload, isLoading } = useQuery({
        queryKey: ['case-requirements', applicationId],
        queryFn: () => apiClient<any>(`/api/operations/cases/${applicationId}/requirements`)
    });

    const requirements = payload?.data || [];
    
    const resolveReq = async (id: string, status: string) => {
        if (!confirm(`Mark requirement as ${status}?`)) return;
        const res = await fetch(`/api/operations/requirements/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        if (res.ok) {
            queryClient.invalidateQueries({ queryKey: ['case-requirements', applicationId] });
            queryClient.invalidateQueries({ queryKey: ['applications', applicationId] }); // To update derived fields on case
        } else {
            const err = await res.json();
            alert(err.error?.message || 'Failed to update requirement');
        }
    };

    return (
        <div className="bg-slate-900 border border-rose-200 rounded-md shadow-xl h-full flex flex-col">
            <div className="px-4 py-3 border-b border-rose-100 bg-rose-50 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-bold text-rose-900">Case Requirements</h3>
                <span className="bg-rose-200 text-rose-800 text-xs font-bold px-2 py-0.5 rounded-full">{requirements.filter((r:any) => r.status === 'OPEN').length} Open</span>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
                {isLoading ? (
                    <div className="text-center text-sm text-slate-400 py-4">Loading requirements...</div>
                ) : requirements.length === 0 ? (
                    <div className="text-center text-sm text-slate-500 py-8 italic border-2 border-dashed border-slate-800 rounded">
                        No outstanding requirements.
                    </div>
                ) : (
                    requirements.map((req: any) => (
                        <div key={req.id} className={`border rounded-md p-3 ${req.status === 'OPEN' ? 'border-rose-200 bg-rose-50/30' : 'border-slate-800 bg-slate-800'}`}>
                            <div className="flex justify-between items-start mb-2">
                                <span className={`font-bold text-sm ${req.status === 'OPEN' ? 'text-rose-900' : 'text-slate-300'}`}>{req.title}</span>
                                <span className={`text-xs font-bold uppercase px-1.5 py-0.5 rounded ${
                                    req.status === 'OPEN' ? 'bg-rose-100 text-rose-700' :
                                    req.status === 'RECEIVED' ? 'bg-emerald-100 text-emerald-400' :
                                    req.status === 'WAIVED' ? 'bg-slate-200 text-slate-300' :
                                    'bg-slate-800 text-slate-400'
                                }`}>{req.status}</span>
                            </div>
                            <p className="text-sm text-slate-600 mb-2">{req.description}</p>
                            
                            {!isAgentOrManager && req.status === 'OPEN' && (
                                <div className="mt-3 pt-3 border-t border-rose-100 flex gap-2">
                                    <button onClick={() => resolveReq(req.id, 'RECEIVED')} className="text-xs font-semibold bg-slate-900 border border-emerald-200 text-emerald-400 px-2 py-1 rounded hover:bg-emerald-900/30">Mark Received</button>
                                    <button onClick={() => resolveReq(req.id, 'WAIVED')} className="text-xs font-semibold bg-slate-900 border border-slate-800 text-slate-600 px-2 py-1 rounded hover:bg-slate-800/40">Waive</button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
