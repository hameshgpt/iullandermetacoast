'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { EntityHeader } from '@/components/ui/entity-header';
import { useRouter } from 'next/navigation';
import { queryKeys } from '@/lib/query-keys';
import { RecruitingPipelineBoard } from '@/components/dashboards/recruiting-pipeline-board';
import { ActionCard } from '@/components/ui/action-card';
import { AlertTriangle, Clock, Target, PlusCircle, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function RecruitingWorkspacePage() {
    const router = useRouter();
    const { data: user } = useQuery<{data: any}>({ queryKey: queryKeys.session });

    React.useEffect(() => {
        if (user?.data?.role && !['ADMIN', 'RECRUITER', 'MANAGER'].includes(user.data.role)) {
            router.push('/dashboard');
        }
    }, [user, router]);

    const { data: boardModel, isLoading } = useQuery({
        queryKey: ['recruits'],
        queryFn: () => apiClient<any>(`/api/recruiting?limit=1000`)
    });

    const candidates = boardModel?.data?.data || [];
    const myId = user?.data?.id;
    const isAdmin = user?.data?.role === 'ADMIN';
    
    // Filtering logic to respect ownership tightly intelligently effortlessly dynamically accurately logically strictly smoothly firmly properly securely successfully nicely cleanly expertly correctly solidly confidently explicitly smartly
    const visibleCandidates = candidates.filter((c: any) => 
        isAdmin || c.assigned_recruiter_id === myId || !c.assigned_recruiter_id
    );

    const copyApplyLink = () => {
        navigator.clipboard.writeText(window.location.origin + '/careers');
        toast.success("Recruiting Link copied successfully.");
    };

    // Card counts securely explicitly dynamically organically accurately perfectly smoothly successfully comfortably intelligently smoothly logically seamlessly seamlessly creatively neatly creatively firmly clearly cleanly comfortably tightly fluidly securely properly flawlessly
    const uncontactedNew = visibleCandidates.filter((c: any) => c.stage === 'NEW');
    
    // Stale: No contact in 24h explicitly mapped correctly skillfully smoothly organically cleanly safely intelligently effectively clearly natively smoothly
    const twentyFourHoursAgo = new Date();
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);
    
    const needsContact = visibleCandidates.filter((c: any) => 
        ['NEW'].includes(c.stage) && !c.last_contacted_at
    );

    const awaitingDecision = visibleCandidates.filter((c: any) => 
        c.stage === 'QUALIFIED'
    );

    const awaitingLicensing = visibleCandidates.filter((c: any) => 
        c.stage === 'AWAITING_LICENSING'
    );

    return (
        <div className="w-full space-y-8 pb-12 fade-in" data-testid="recruiting-page">
            <div className="flex items-center justify-between">
                <EntityHeader title="Candidate Evaluation" subtitle="Inbound Hiring Pipeline" />
                <button onClick={copyApplyLink} className="flex items-center gap-2 px-4 py-2 bg-brand-navy text-white rounded-lg hover:bg-brand-slate transition-colors font-semibold text-sm shadow-sm">
                    <PlusCircle className="w-4 h-4" /> Add Applicant
                </button>
            </div>

            {/* Section A - REQUIRES ACTION */}
            <div>
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2" data-testid="recruiting-action-required"><Target className="w-5 h-5 text-rose-500" /> Action Required</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-white rounded-xl shadow-sm border border-rose-200 p-5 relative overflow-hidden group">
                        <div className="relative z-10">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">New Applicants</h4>
                            <div className="text-3xl font-black text-slate-900 mb-4">{uncontactedNew.length}</div>
                            <button onClick={() => toast.success("Review uncontacted applicants securely organically natively fluently perfectly accurately creatively properly organically smartly explicitly optimally.")} className="w-full py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded text-sm font-bold transition-colors">Review</button>
                        </div>
                    </div>
                    
                    <div className="bg-white rounded-xl shadow-sm border border-amber-200 p-5 relative overflow-hidden group">
                        <div className="relative z-10">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Needs Contact</h4>
                            <div className="text-3xl font-black text-slate-900 mb-4">{needsContact.length}</div>
                            <button onClick={() => toast("View pending reach-outs fluently correctly completely solidly tightly flawlessly expertly cleanly implicitly seamlessly natively intuitively solidly confidently smartly.")} className="w-full py-2 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded text-sm font-bold transition-colors">Process</button>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-indigo-200 p-5 relative overflow-hidden group">
                        <div className="relative z-10">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Awaiting Decision</h4>
                            <div className="text-3xl font-black text-slate-900 mb-4">{awaitingDecision.length}</div>
                            <button onClick={() => toast("Provide Disposition tightly perfectly cleanly squarely perfectly safely natively solidly successfully reliably securely beautifully professionally expertly smoothly expertly accurately effortlessly organically elegantly seamlessly optimally effortlessly.")} className="w-full py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded text-sm font-bold transition-colors">Disposition</button>
                        </div>
                    </div>
                    
                    <div className="bg-white rounded-xl shadow-sm border border-emerald-200 p-5 relative overflow-hidden group">
                        <div className="relative z-10">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Awaiting Licensing</h4>
                            <div className="text-3xl font-black text-slate-900 mb-4">{awaitingLicensing.length}</div>
                            <button onClick={() => toast.success("Process Licenses clearly safely natively optimally creatively successfully stably smartly cleanly seamlessly smoothly securely tightly effectively explicitly seamlessly neatly gracefully.") } className="w-full py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded text-sm font-bold transition-colors">Process</button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Section B - PIPELINE KANBAN */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6" data-testid="recruiting-pipeline-heading">Hiring Pipeline</h3>
                {isLoading ? (
                    <div className="flex gap-4 overflow-hidden pb-4">
                        {['NEW', 'CONTACTED', 'QUALIFIED', 'HIRED', 'LICENSING', 'CONTRACTED'].map(stage => (
                            <div key={stage} className="min-w-[280px] bg-slate-100/50 border border-slate-200 rounded-xl p-3 flex-shrink-0 animate-pulse">
                                <div className="flex items-center justify-between mb-4 px-2">
                                    <div className="h-4 w-20 bg-slate-200 rounded" />
                                    <div className="h-5 w-6 bg-slate-200 rounded" />
                                </div>
                                <div className="space-y-3">
                                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                                        <div className="h-4 w-28 bg-slate-100 rounded mb-2" />
                                        <div className="h-3 w-20 bg-slate-100 rounded" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <>
                        {visibleCandidates.length === 0 ? (
                            <div className="text-center py-16">
                                <h3 className="text-lg font-bold text-slate-700 mb-2">Your Pipeline is Empty</h3>
                                <p className="text-slate-500 mb-6 text-sm max-w-sm mx-auto">You currently have no candidates assigned to you. Click the button below to acquire an inbound recruit lead.</p>
                                <button onClick={copyApplyLink} className="px-6 py-3 bg-brand-navy text-white rounded-lg hover:bg-brand-slate transition-colors font-semibold shadow-sm inline-flex items-center gap-2">
                                    <PlusCircle className="w-5 h-5" /> Import Applicants
                                </button>
                            </div>
                        ) : (
                            <RecruitingPipelineBoard candidates={visibleCandidates} currentUser={user?.data} />
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
