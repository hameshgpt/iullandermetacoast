import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { ActionCard } from '@/components/ui/action-card';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { Target, DollarSign, Activity, FileSignature, AlertCircle, Banknote, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { AgentPerformanceTable } from '@/components/dashboards/performance-tables';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { AdPerformanceResponseDto } from '@/lib/validators/ad-performance';

export function ManagerDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const cvs = data.conversion_metrics;
    const queues = data.queue_summary;
    const ranks = data.premium_by_agent || [];
    
    // Explicitly parse the ranking logic
    const topPerformers = [...ranks].sort((a, b) => b.total - a.total).slice(0, 3);
    const bottomPerformers = [...ranks].filter(r => r.total === 0 || r.total < 500);

    const { data: adPerfRes } = useQuery({
        queryKey: ['team-ad-performance', user?.id],
        queryFn: () => apiClient<AdPerformanceResponseDto>(`/api/admin/ad-performance?managerId=${user?.id}`)
    });

    const summary = adPerfRes?.data?.summary;
    const teamSpend = summary?.total_spend || 0;
    const teamSoldDeals = summary?.total_sold_deals || 0;
    const teamCpa = summary?.blended_cpa || 0;
    
    const rows = adPerfRes?.data?.rows || [];
    const agentsWithDeals = rows.filter((a) => a.sold_deals_attributed > 0);
    const sortedCpas = [...agentsWithDeals].sort((a, b) => a.cpa - b.cpa);
    const bestCpa = sortedCpas.length > 0 ? sortedCpas[0].cpa : 0;
    const worstCpa = sortedCpas.length > 0 ? sortedCpas[sortedCpas.length - 1].cpa : 0;

    return (
        <div className="space-y-12 fade-in">
            <LiveWinTicker />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard 
                    title="Team Written Premium" 
                    value={`$${(kpis.written_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                    icon={<DollarSign />} 
                    accentColor="primary"
                    trendVariant="up"
                    description="Gross MTD"
                />
                <StatCard 
                    title="Team Estimated Commission" 
                    value={`$${(kpis.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                    icon={<FileSignature />} 
                    accentColor="secondary"
                    trendVariant="up"
                    description="Earned Potential"
                />
                <StatCard 
                    title="Agency Override Spread" 
                    value={`$${(kpis.total_agency_override || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                    icon={<Activity />} 
                    accentColor="primary"
                    trendVariant="up"
                    description="Net Margin"
                />
                <StatCard 
                    title="Team Paid Commissions" 
                    value={`$${(kpis.paid_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                    icon={<Banknote />} 
                    accentColor="neutral"
                    trendVariant="up"
                    description="Carrier Settled"
                />
            </div>

            {/* Manager Action Strip: Team Bottlenecks */}
            <div>
                <h3 className="text-[15px] font-semibold text-slate-100 tracking-tight mb-4">Team Bottlenecks Requiring Action</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <ActionCard 
                        title="Team Underwriting Referrals"
                        count={queues.underwriting_referrals}
                        href="/applications?queue=underwriting"
                        urgency={queues.underwriting_referrals > 5 ? 'high' : (queues.underwriting_referrals > 0 ? 'medium' : 'low')}
                    />
                    <ActionCard 
                        title="Needs Comp Review"
                        count={queues.needs_review_commissions || 0}
                        href="/agency/comp-review"
                        urgency={(queues.needs_review_commissions || 0) > 0 ? 'high' : 'low'}
                    />
                    <ActionCard 
                        title="Agents Needing Coaching"
                        count={bottomPerformers.length}
                        href="/dashboard"
                        urgency={bottomPerformers.length > 0 ? 'high' : 'low'}
                    />
                </div>
            </div>

            {/* Team Acquisition Efficiency */}
            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-8">
                <h3 className="text-[14px] font-medium text-slate-200 tracking-tight mb-8">Team Acquisition Efficiency (MTD)</h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center divide-x divide-slate-800">
                    <div>
                        <div className="text-3xl font-normal tracking-tight text-slate-100 font-mono">${teamSpend.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                        <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Team Spend</div>
                    </div>
                    <div>
                        <div className="text-3xl font-normal tracking-tight text-slate-200">{teamSoldDeals}</div>
                        <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Team Sold Deals</div>
                    </div>
                    <div>
                        <div className="text-3xl font-medium tracking-tight text-brand-blue font-mono">${teamCpa.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                        <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Team CPA</div>
                    </div>
                    <div>
                        <div className="text-3xl font-medium tracking-tight text-emerald-400 font-mono">${bestCpa.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                        <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Best Agent CPA</div>
                    </div>
                    <div>
                        <div className="text-3xl font-medium tracking-tight text-rose-400 font-mono">${worstCpa.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                        <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Worst Agent CPA</div>
                    </div>
                </div>
            </div>

            {/* Team Book Quality */}
            {data.persistency && (
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-8">
                    <h3 className="text-[14px] font-medium text-slate-200 tracking-tight mb-8">Team Book Quality (Lifetime Retention)</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center divide-x divide-slate-800">
                        <div>
                            <div className="text-3xl font-normal tracking-tight text-slate-100">{(data.persistency.persistency_rate || 0).toFixed(1)}%</div>
                            <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Policy Rate</div>
                        </div>
                        <div>
                            <div className="text-3xl font-medium tracking-tight text-emerald-400">{(data.persistency.premium_retention || 0).toFixed(1)}%</div>
                            <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Premium Ret.</div>
                        </div>
                        <div>
                            <div className="text-3xl font-normal tracking-tight text-slate-200">{(data.persistency.active_policies || 0).toLocaleString()}</div>
                            <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Active Pols</div>
                        </div>
                        <div>
                            <div className="text-3xl font-medium tracking-tight text-rose-400">{(data.persistency.lapsed_cancelled_count || 0).toLocaleString()}</div>
                            <div className="text-[12px] font-medium text-slate-400 tracking-wide mt-2">Lapses</div>
                        </div>
                    </div>
                </div>
            )}

            {/* People Operations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <h3 className="text-[13px] font-medium text-slate-400 mb-3 ml-1">Top Performers</h3>
                    <div className="bg-transparent rounded-2xl border border-dashed border-slate-700 sys-tbl-shell overflow-hidden">
                        {topPerformers.length === 0 ? (
                            <div className="p-8 text-center text-[13px] text-slate-500 font-medium tracking-wide">No performance data tracked yet.</div>
                        ) : (
                            <div className="divide-y divide-slate-800 bg-slate-900">
                                {topPerformers.map((agent, i) => (
                                    <Link key={agent.agent_id} href={`/applications?agentId=${agent.agent_id}`} className="block px-6 py-4 hover:bg-slate-800/40 transition-colors">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center font-medium text-[11px] text-slate-400 border border-slate-700">
                                                    {i + 1}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-[14px] text-slate-200 hover:text-slate-100 transition-colors">{agent.agent_name}</p>
                                                    <p className="text-[12px] font-medium text-slate-400 tracking-wide mt-0.5">Top Tier Producer</p>
                                                </div>
                                            </div>
                                            <p className="font-medium text-[15px] tracking-tight text-slate-200 font-mono">${agent.total.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                
                <div>
                    <h3 className="text-[13px] font-medium text-slate-400 mb-3 ml-1">Attention Required</h3>
                    <div className="bg-transparent rounded-2xl border border-dashed border-slate-700 sys-tbl-shell overflow-hidden">
                        {bottomPerformers.length === 0 ? (
                            <div className="p-8 flex flex-col items-center justify-center text-center">
                                <Users className="w-6 h-6 text-emerald-400 mb-3 opacity-80" />
                                <p className="text-[13px] font-medium text-emerald-400">All active agents are producing efficiently.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-800 bg-slate-900">
                                {bottomPerformers.map(agent => (
                                    <Link key={agent.agent_id} href={`/applications?agentId=${agent.agent_id}`} className="block px-6 py-4 hover:bg-slate-800/40 transition-colors">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                                <p className="font-medium text-[14px] text-slate-200 hover:text-slate-100 transition-colors">{agent.agent_name}</p>
                                            </div>
                                            <p className="text-[13px] font-medium tracking-tight text-slate-400 font-mono">${agent.total.toLocaleString()}</p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {/* Team Performance Intelligence */}
            <div className="pt-2">
                <AgentPerformanceTable />
            </div>
        </div>
    );
}
