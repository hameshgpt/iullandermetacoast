import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import toast from 'react-hot-toast';
import { CheckCircle2, XCircle, ArrowRight, UserPlus, ClipboardCheck, Briefcase, FileSignature, ShieldCheck } from 'lucide-react';

const STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'HIRED', 'AWAITING_LICENSING', 'CONTRACTED'];

export function RecruitingPipelineBoard({ candidates, currentUser }: { candidates: any[], currentUser: any }) {
    const queryClient = useQueryClient();
    const [rejectingId, setRejectingId] = React.useState<string | null>(null);

    const updateStageMutation = useMutation({
        mutationFn: async ({ id, payload }: { id: string, payload: any }) => {
            return apiClient(`/api/recruiting/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['recruits'] });
            queryClient.invalidateQueries({ queryKey: ['dashboards', 'recruiter'] });
            toast.success('Pipeline updated.');
        },
        onError: (e: any) => toast.error(e.message || 'Update failed.')
    });

    const setDisposition = (id: string, stage: string) => {
        updateStageMutation.mutate({ 
            id, 
            payload: { 
                last_contacted_at: new Date().toISOString(),
                stage: stage
            }
        });
    };

    const assignToMe = (id: string) => {
        updateStageMutation.mutate({ id, payload: { assigned_recruiter_id: currentUser?.id } });
    };

    // Filter pipeline by stage
    const relevantCandidates = candidates.filter(c => STAGES.includes(c.stage));

    return (
        <div className="flex overflow-x-auto pb-8 gap-4 items-start snap-x" style={{ minHeight: '600px' }}>
            {STAGES.map(stage => {
                const stageCandidates = relevantCandidates.filter(c => c.stage === stage);
                
                return (
                    <div key={stage} className="min-w-[320px] max-w-[320px] rounded-xl flex-shrink-0 snap-start">
                        <div className="flex items-center justify-between mb-4 px-2">
                            <h3 className="font-medium text-[13px] text-slate-500 uppercase tracking-widest">{stage.replace('_', ' ')}</h3>
                            <span className="bg-slate-100 text-slate-600 text-[11px] font-medium px-2 py-0.5 rounded-full">{stageCandidates.length}</span>
                        </div>
                        
                        <div className="space-y-4">
                            {stageCandidates.map(c => (
                                <div key={c.id} className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.03)] hover:shadow-md transition-shadow relative group" data-testid="pipeline-card">
                                    <div className="flex justify-between items-start mb-1.5">
                                        <div className="font-medium text-[15px] text-slate-800 truncate group-hover:text-slate-900 transition-colors">{c.first_name} {c.last_name}</div>
                                        <div className="text-[11px] font-medium text-slate-500 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md">
                                            {c.state || 'N/A'}
                                        </div>
                                    </div>
                                    
                                    <div className="text-[13px] font-medium text-slate-500 tracking-wide mb-3">{c.phone}</div>

                                    {c.assigned_recruiter_id ? (
                                        <div className="mb-4 text-[11px] font-medium text-teal-700 bg-teal-50/50 border border-teal-100/50 px-2 py-1 rounded-md inline-flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 inline-block" />
                                            {currentUser?.id === c.assigned_recruiter_id 
                                                ? `Assigned to You`
                                                : `Recruiter Assigned`
                                            }
                                        </div>
                                    ) : (
                                        <div className="mb-4 text-[11px] font-medium text-amber-600 bg-amber-50/50 border border-amber-100/50 px-2 py-1 rounded-md inline-block">
                                            Unassigned
                                        </div>
                                    )}

                                    <div className="flex flex-col gap-2 mt-2 pt-4 border-t border-slate-100/60 w-full">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="relative flex-1">
                                                <select 
                                                    className="w-full appearance-none bg-slate-50/50 border border-slate-200 text-slate-700 text-[12px] font-medium rounded-md pl-3 pr-8 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-accent/20 hover:bg-slate-100/50 transition-colors shadow-sm cursor-pointer"
                                                    value={c.stage}
                                                    onChange={(e) => setDisposition(c.id, e.target.value)}
                                                >
                                                    <option value="" disabled>Move to stage...</option>
                                                    {STAGES.map(s => (
                                                        <option key={s} value={s}>{s.replace('_', ' ')}</option>
                                                    ))}
                                                </select>
                                                <ArrowRight className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            </div>
                                            
                                            {rejectingId === c.id ? (
                                                <div className="flex items-center gap-1 shrink-0 animate-in fade-in zoom-in-95 duration-200">
                                                    <button onClick={() => { setDisposition(c.id, 'REJECTED'); setRejectingId(null); }} className="px-2.5 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 hover:border-rose-300 rounded-md text-[11px] font-bold transition-all shadow-sm">
                                                        Confirm
                                                    </button>
                                                    <button onClick={() => setRejectingId(null)} className="px-2 py-1.5 bg-white text-slate-500 border border-slate-200 hover:bg-slate-50 rounded-md text-[11px] font-medium transition-colors shadow-sm">
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <button onClick={() => setRejectingId(c.id)} title="Reject Candidate" className="p-2 shrink-0 bg-transparent border border-transparent hover:border-rose-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-md transition-colors">
                                                    <XCircle className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>

                                        {!c.assigned_recruiter_id && (
                                            <button onClick={() => assignToMe(c.id)} className="w-full mt-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-800 text-white hover:bg-slate-700 rounded-md text-[12px] font-medium transition-colors shadow-sm">
                                                <UserPlus className="w-3.5 h-3.5" /> Claim Candidate
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {stageCandidates.length === 0 && (
                                <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center text-[12px] font-medium text-slate-400 bg-transparent sys-tbl-shell">
                                    Queue Empty
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
