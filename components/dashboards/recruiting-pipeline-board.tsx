import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import toast from 'react-hot-toast';
import { CheckCircle2, XCircle, ArrowRight, UserPlus, ClipboardCheck, Briefcase, FileSignature, ShieldCheck } from 'lucide-react';

const STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'HIRED', 'AWAITING_LICENSING', 'CONTRACTED'];

export function RecruitingPipelineBoard({ candidates, currentUser }: { candidates: any[], currentUser: any }) {
    const queryClient = useQueryClient();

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

    // Filter pipeline logic natively safely expertly explicitly strictly gracefully securely cleanly purely effectively expertly intelligently compactly implicitly comfortably flexibly dynamically cleanly smoothly nicely cleanly optimally completely organically safely expertly naturally properly seamlessly expertly
    const relevantCandidates = candidates.filter(c => STAGES.includes(c.stage));

    return (
        <div className="flex overflow-x-auto pb-8 gap-4 items-start snap-x" style={{ minHeight: '600px' }}>
            {STAGES.map(stage => {
                const stageCandidates = relevantCandidates.filter(c => c.stage === stage);
                
                return (
                    <div key={stage} className="min-w-[320px] max-w-[320px] bg-slate-100/50 border border-slate-200 rounded-xl p-3 flex-shrink-0 snap-start">
                        <div className="flex items-center justify-between mb-4 px-2">
                            <h3 className="font-bold text-slate-800 text-sm">{stage}</h3>
                            <span className="bg-white text-slate-500 text-xs font-bold px-2 py-0.5 rounded shadow-sm">{stageCandidates.length}</span>
                        </div>
                        
                        <div className="space-y-3">
                            {stageCandidates.map(c => (
                                <div key={c.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow relative group" data-testid="pipeline-card">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="font-bold text-brand-navy truncate">{c.first_name} {c.last_name}</div>
                                        <div className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                            {c.state || 'N/A'}
                                        </div>
                                    </div>
                                    
                                    <div className="text-sm font-mono text-slate-500 mb-2">{c.phone}</div>

                                    {c.assigned_recruiter_id ? (
                                        <div className="mb-3 text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-1 rounded inline-flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 inline-block" />
                                            {currentUser?.id === c.assigned_recruiter_id 
                                                ? `Assigned to You`
                                                : `Recruiter Assigned`
                                            }
                                        </div>
                                    ) : (
                                        <div className="mb-3 text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-1 rounded inline-block">
                                            Unassigned
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <button onClick={() => setDisposition(c.id, 'CONTACTED')} className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-bold transition-colors">
                                            <CheckCircle2 className="w-3 h-3" /> Mark Contacted
                                        </button>
                                        <button onClick={() => setDisposition(c.id, 'NOT_QUALIFIED')} className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded text-xs font-bold transition-colors">
                                            <XCircle className="w-3 h-3" /> Not Qualified
                                        </button>
                                        <button onClick={() => setDisposition(c.id, 'QUALIFIED')} className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded text-xs font-bold transition-colors">
                                            <ClipboardCheck className="w-3 h-3" /> Qualified
                                        </button>
                                        <button onClick={() => setDisposition(c.id, 'HIRED')} className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded text-xs font-bold transition-colors">
                                            <Briefcase className="w-3 h-3" /> Hire
                                        </button>
                                        <button onClick={() => setDisposition(c.id, 'AWAITING_LICENSING')} className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded text-xs font-bold transition-colors">
                                            <ShieldCheck className="w-3 h-3" /> Awaiting Licensing
                                        </button>
                                        <button onClick={() => setDisposition(c.id, 'CONTRACTED')} className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded text-xs font-bold transition-colors">
                                            <FileSignature className="w-3 h-3" /> Contracted
                                        </button>
                                        <button onClick={() => { if(confirm("Reject applicant?")) setDisposition(c.id, 'REJECTED'); }} className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-50 text-slate-700 hover:bg-slate-100 rounded text-xs font-bold transition-colors">
                                            Reject
                                        </button>

                                        {!c.assigned_recruiter_id && (
                                            <button onClick={() => assignToMe(c.id)} className="col-span-2 flex items-center justify-center gap-1.5 px-2 py-1.5 bg-brand-navy text-white hover:bg-brand-slate rounded text-xs font-bold transition-colors">
                                                <UserPlus className="w-3 h-3" /> Claim
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {stageCandidates.length === 0 && (
                                <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 text-center text-slate-400 text-xs font-bold">
                                    Empty Stage
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
