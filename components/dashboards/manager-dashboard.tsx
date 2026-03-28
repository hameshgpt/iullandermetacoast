import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { ActionCard } from '@/components/ui/action-card';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { Target, DollarSign, Activity, FileSignature, AlertCircle, Banknote, ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { AgencyRecordsPanel } from '@/components/dashboards/agency-records-panel';
import { LiveWinTicker } from '@/components/dashboards/live-win-ticker';
import { TopProducerCard } from '@/components/dashboards/top-producer-card';
import { AgentPerformanceTable, RecruiterPerformanceTable } from '@/components/dashboards/performance-tables';
import Link from 'next/link';

export function ManagerDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const cvs = data.conversion_metrics;
    const queues = data.queue_summary;
    const ranks = data.premium_by_agent || [];
    
    // Explicitly parse the ranking logic
    const topPerformers = [...ranks].sort((a, b) => b.total - a.total).slice(0, 3);
    const bottomPerformers = [...ranks].filter(r => r.total === 0 || r.total < 500);

    return (
        <div className="space-y-8 fade-in">
            <LiveWinTicker />
            
            <AgencyRecordsPanel />
            
            {data.premium_by_agent && data.premium_by_agent.length > 0 && (
                <div className="mb-2">
                    <h3 className="text-sm font-bold text-brand-navy uppercase tracking-widest mb-3 flex items-center gap-2"><Target className="w-4 h-4 text-emerald-500" /> Top Producer This Week</h3>
                    <div className="max-w-md">
                        <TopProducerCard agent={data.premium_by_agent[0]} title="Weekly Champion" />
                    </div>
                </div>
            )}
            
            {/* Top Row: Team Production Overview */}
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
                    title="Team Calculated Commission" 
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
                <h3 className="text-lg font-bold text-brand-navy mb-4">Team Bottlenecks Requiring Action</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <ActionCard 
                        title="Team Underwriting Referrals"
                        count={queues.underwriting_referrals}
                        href="/applications?queue=underwriting"
                        urgency={queues.underwriting_referrals > 5 ? 'high' : (queues.underwriting_referrals > 0 ? 'medium' : 'low')}
                    />
                    <ActionCard 
                        title="Agents Needing Coaching"
                        count={bottomPerformers.length}
                        href="/dashboard"
                        urgency={bottomPerformers.length > 0 ? 'high' : 'low'}
                    />
                </div>
            </div>

            {/* Team Book Quality */}
            {data.persistency && (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-5">
                    <h3 className="text-xs font-bold text-slate-600 uppercase tracking-widest mb-4">Team Book Quality (Lifetime Retention)</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center divide-x divide-slate-100">
                        <div>
                            <div className="text-xl font-black text-brand-navy">{data.persistency.persistency_rate.toFixed(1)}%</div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Policy Rate</div>
                        </div>
                        <div>
                            <div className="text-xl font-black text-emerald-600">{data.persistency.premium_retention.toFixed(1)}%</div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Premium Ret.</div>
                        </div>
                        <div>
                            <div className="text-xl font-bold text-slate-700">{data.persistency.active_policies.toLocaleString()}</div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Active Pols</div>
                        </div>
                        <div>
                            <div className="text-xl font-bold text-red-500">{data.persistency.lapsed_cancelled_count.toLocaleString()}</div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Lapses</div>
                        </div>
                    </div>
                </div>
            )}

            {/* People Operations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Top Performers</h3>
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                        {topPerformers.length === 0 ? (
                            <div className="p-8 text-center text-slate-500 font-medium">No performance data tracked yet.</div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {topPerformers.map((agent, i) => (
                                    <Link key={agent.agent_id} href={`/applications?agentId=${agent.agent_id}`} className="block p-4 hover:bg-slate-50 transition-colors">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <div className="w-8 h-8 rounded-full bg-brand-light flex items-center justify-center font-bold text-brand-navy border border-brand-border">
                                                    {i + 1}
                                                </div>
                                                <div>
                                                    <p className="font-semibold text-slate-900 hover:text-blue-600 hover:underline">{agent.agent_name}</p>
                                                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Top Tier Producer</p>
                                                </div>
                                            </div>
                                            <p className="font-mono font-bold text-emerald-700">${agent.total.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
                
                <div>
                    <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Attention Required</h3>
                    <div className="bg-white rounded-xl border border-red-200 overflow-hidden shadow-sm">
                        {bottomPerformers.length === 0 ? (
                            <div className="p-12 flex flex-col items-center justify-center text-center bg-emerald-50 text-emerald-800">
                                <Users className="w-8 h-8 opacity-40 mb-2" />
                                <p className="font-medium">All active agents are producing efficiently.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-red-100 bg-red-50/20">
                                {bottomPerformers.map(agent => (
                                    <Link key={agent.agent_id} href={`/applications?agentId=${agent.agent_id}`} className="block p-4 hover:bg-red-50/50 transition-colors">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <AlertCircle className="w-4 h-4 text-red-500" />
                                                <p className="font-medium text-slate-900 hover:text-blue-600 hover:underline">{agent.agent_name}</p>
                                            </div>
                                            <p className="text-sm font-mono text-slate-500">${agent.total.toLocaleString()}</p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {/* Team Performance Intelligence */}
            <div className="pt-8 border-t border-slate-200">
                <AgentPerformanceTable />
                <RecruiterPerformanceTable />
            </div>
        </div>
    );
}
