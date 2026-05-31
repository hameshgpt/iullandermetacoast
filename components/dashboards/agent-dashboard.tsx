import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { ActionCard } from '@/components/ui/action-card';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { DollarSign, ShieldCheck, Trophy, Target, Activity, Star, FileSignature } from 'lucide-react';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { PersonalPerformancePace } from '@/components/dashboards/performance-tables';
import Link from 'next/link';
import { getApplicationDisplayStatus, getApplicationDisplayBadgeVariant } from '@/lib/utils/application-status';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AdPerformanceResponseDto } from '@/lib/validators/ad-performance';

export function AgentDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const recents = data.recent_applications || [];
    const rankings = data.premium_by_agent || [];
    const queues = data.queue_summary;
    
    let myRankString = 'No Rank Yet';
    let gapToNext = 'Close your first deal to enter rankings';

    const myRankIdx = rankings.findIndex((r: any) => r.agent_id === user.id);
    
    let gapToLeader = 'System Leader';
    let gapToNextNum = '$0';

    if (myRankIdx !== -1 && (kpis.written_deal_count > 0 || kpis.placed_deal_count > 0)) {
        myRankString = `#${myRankIdx + 1}`;
        if (myRankIdx > 0 && rankings[myRankIdx - 1]) {
            const diffNext = rankings[myRankIdx - 1].total - rankings[myRankIdx].total;
            gapToNextNum = `$${diffNext.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
            gapToNext = `${gapToNextNum} to surpass ${rankings[myRankIdx - 1].agent_name.split(' ')[0]}`;
        } else if (myRankIdx === 0) {
            gapToNext = 'System Leader';
        }

        if (myRankIdx > 0 && rankings[0]) {
            const diffLeader = rankings[0].total - rankings[myRankIdx].total;
            gapToLeader = `$${diffLeader.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
        }
    }

    const { data: adPerfRes } = useQuery({
        queryKey: ['my-ad-performance'],
        queryFn: () => apiClient<AdPerformanceResponseDto>(`/api/admin/ad-performance`)
    });

    const myAttribution = adPerfRes?.data?.rows?.[0] || { 
        spend_attributed: 0, 
        sold_deals_attributed: 0, 
        cpa: 0,
        cost_per_qualified_call: 0,
        written_premium: 0,
        net_margin: 0
    };

    return (
        <div className="space-y-10 fade-in">
            <LiveWinTicker />

            <PersonalPerformancePace />

            {/* PERFORMANCE KPIs */}
            {kpis.written_deal_count === 0 && kpis.placed_deal_count === 0 ? (
                <div className="bg-transparent sys-tbl-shell border border-dashed border-slate-700 rounded-2xl p-12 text-center my-8">
                    <div className="relative z-10 max-w-lg mx-auto flex flex-col items-center">
                        <div className="w-16 h-16 bg-slate-800 border border-slate-700 rounded-full flex items-center justify-center mb-5">
                            <Target className="w-7 h-7 text-slate-500" />
                        </div>
                        <h2 className="text-[18px] font-medium text-slate-200 tracking-tight mb-2">No production yet</h2>
                        <p className="text-[14px] text-slate-400 mb-8">Start by producing your first application to initialize your flow metrics and join the leaderboard.</p>
                        <Link href="/clients/new" className="inline-block bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-[13px] border border-slate-700 px-6 py-2.5 rounded-md transition-colors shadow-sm">
                            Add Client
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="space-y-12">
                    {/* Action Queue */}
                    {queues && queues.underwriting_referrals > 0 && (
                        <div>
                            <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4">Awaiting Your Action</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {queues.underwriting_referrals > 0 && (
                                    <ActionCard 
                                        title="Underwriting Needs Info"
                                        count={queues.underwriting_referrals}
                                        href="/applications?queue=underwriting"
                                        urgency="high"
                                    />
                                )}
                            </div>
                        </div>
                    )}

                    {/* PRIMARY ROW — Top Level Reality */}
                    <div>
                        <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4">Personal Production</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6">
                        <StatCard 
                            title="Written Premium" 
                            value={`$${(kpis.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<DollarSign />} 
                            accentColor="primary"
                            size="large"
                            description={`${(kpis.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} Placed In-Force`}
                        />
                        <StatCard 
                            title="Paid Commission" 
                            value={`$${(kpis.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<FileSignature />} 
                            accentColor="success"
                            size="large"
                            description="Finalized & Placed"
                        />
                        <StatCard 
                            title="Estimated Pipeline" 
                            value={`$${(kpis.estimated_pipeline_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<DollarSign />} 
                            accentColor="warning"
                            size="large"
                            description="Pending Verification"
                        />
                        <StatCard 
                            title="Written Deals" 
                            value={kpis.written_deal_count.toLocaleString()} 
                            icon={<ShieldCheck />} 
                            accentColor="secondary"
                            size="large"
                            description={`${kpis.placed_deal_count} Placed Deals`}
                        />
                        <StatCard 
                            title="Current Rank" 
                            value={myRankString} 
                            icon={<Trophy />} 
                            accentColor="neutral"
                            size="large"
                            description={gapToNext || 'Live Written Leaderboard'}
                        />
                    </div>
                </div>

                {/* SECONDARY ROW — Personal Bests */}
                    <div className="mt-12 mb-8">
                        <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4">Personal Records</h3>
                        <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-b border-slate-800 divide-y md:divide-y-0 md:divide-x divide-slate-800">
                                <div className="p-6 md:p-8 col-span-1 md:col-span-2 flex items-start justify-between bg-slate-800/30">
                                    <div className="flex flex-col gap-1.5">
                                        <div className="text-[12px] font-medium text-slate-400 tracking-wide">Largest Single Premium</div>
                                        <div className="text-3xl lg:text-4xl font-normal tracking-tight text-slate-100 font-mono">${(kpis.largest_single_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                    </div>
                                    <Star className="w-6 h-6 text-amber-400 opacity-80 mt-1" />
                                </div>
                                <div className="p-6 md:p-8 flex flex-col justify-center text-center md:text-left">
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mb-2">Best Day</div>
                                    <div className="text-3xl font-normal tracking-tight text-slate-200 font-mono">${(kpis.best_day_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                </div>
                                <div className="p-6 md:p-8 flex flex-col justify-center text-center md:text-left">
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mb-2">Best Week</div>
                                    <div className="text-3xl font-normal tracking-tight text-slate-200 font-mono">${(kpis.best_week_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-800 text-center">
                                <div className="p-6 md:p-8">
                                    <div className="text-2xl font-normal tracking-tight text-slate-200 font-mono">${(kpis.best_month_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Best Month</div>
                                </div>
                                <div className="p-6 md:p-8">
                                    <div className="text-2xl font-normal tracking-tight text-slate-200">{kpis.most_deals_day || 0}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Deals (Day)</div>
                                </div>
                                <div className="p-6 md:p-8 border-t lg:border-t-0 border-slate-800">
                                    <div className="text-2xl font-normal tracking-tight text-slate-200">{kpis.most_deals_week || 0}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Deals (Week)</div>
                                </div>
                                <div className="p-6 md:p-8 border-t lg:border-t-0 border-slate-800">
                                    <div className="text-2xl font-normal tracking-tight text-slate-200">{kpis.most_deals_month || 0}</div>
                                    <div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mt-2">Deals (Month)</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* My Acquisition Efficiency */}
                    <div className="mt-12 mb-8">
                        <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4">My Acquisition Efficiency</h3>
                        <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-6 md:p-8">
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-y-8 gap-x-4 text-center lg:divide-x divide-slate-800">
                                <div className="border-b lg:border-b-0 pb-6 lg:pb-0 border-slate-800">
                                    <div className="text-3xl font-normal tracking-tight text-slate-100 font-mono">${(myAttribution.spend_attributed || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Attributed Spend</div>
                                </div>
                                <div className="border-b lg:border-b-0 pb-6 lg:pb-0 border-slate-800">
                                    <div className="text-3xl font-normal tracking-tight text-slate-200">{myAttribution.sold_deals_attributed || 0}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Sold Deals</div>
                                </div>
                                <div className="border-b md:border-b-0 pb-6 md:pb-0 border-slate-800">
                                    <div className="text-3xl font-medium tracking-tight text-brand-blue font-mono">${(myAttribution.cpa || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">My CPA</div>
                                </div>
                                <div className="border-b md:border-b-0 pb-6 md:pb-0 border-slate-800">
                                    <div className="text-3xl font-normal tracking-tight text-slate-200 font-mono">${(myAttribution.cost_per_qualified_call || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Cost / Qual Call</div>
                                </div>
                                <div>
                                    <div className="text-3xl font-medium tracking-tight text-emerald-400 font-mono">${(myAttribution.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Paid Media WP</div>
                                </div>
                                <div>
                                    <div className="text-3xl font-medium tracking-tight text-emerald-400 font-mono">${(myAttribution.net_margin || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                                    <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Net Margin</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Pipeline Feed */}
            {recents.length > 0 && (
                <div>
                    <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4 flex items-center gap-2">
                        Recent Deals
                    </h3>
                    <div className="bg-transparent sys-tbl-shell border border-dashed border-slate-700 rounded-xl overflow-hidden max-w-2xl">
                        <div className="divide-y divide-slate-800">
                            {recents.slice(0, 3).map((app: any) => (
                                <Link key={app.id} href={`/applications/${app.id}`} className="block px-6 py-4 hover:bg-slate-800/40 transition-colors group">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="font-medium text-[14px] text-slate-200 group-hover:text-slate-100">{app.first_name} {app.last_name}</p>
                                            <p className="text-[12px] font-medium text-slate-400 mt-1">${Number(app.annual_premium || 0).toLocaleString()} • {app.product_type}</p>
                                        </div>
                                        <Badge variant={getApplicationDisplayBadgeVariant(app)}>
                                            {getApplicationDisplayStatus(app)}
                                        </Badge>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </div>
            )}
            
            {/* THIRD SECTION: PRESSURE MATRIX */}
            <div className="mt-12 mb-8">
                <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4">Live Leaderboard Position</h3>
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-6 md:p-8">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center lg:divide-x divide-slate-800">
                        <div className="pb-4 lg:pb-0 border-b lg:border-b-0 border-slate-800">
                            <div className="text-3xl lg:text-4xl font-normal tracking-tight text-slate-100">{myRankString}</div>
                            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mt-2">Current Rank</div>
                        </div>
                        <div className="pb-4 lg:pb-0 border-b lg:border-b-0 border-slate-800">
                            <div className="text-3xl lg:text-4xl font-medium tracking-tight text-rose-400 font-mono">{gapToNextNum}</div>
                            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mt-2">Gap to Next</div>
                        </div>
                        <div>
                            <div className="text-3xl lg:text-4xl font-normal tracking-tight text-amber-300 font-mono">{gapToLeader}</div>
                            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mt-2 mx-auto max-w-[120px] leading-tight">Gap to #{myRankIdx > 0 ? '1' : 'Next'} {(myRankIdx > 0 && rankings[0]) ? `(${rankings[0].agent_name.split(' ')[0]})` : ''}</div>
                        </div>
                        <div>
                            <div className="text-3xl lg:text-4xl font-normal tracking-tight text-slate-600">N/A</div>
                            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mt-2">Best Month Rank</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
