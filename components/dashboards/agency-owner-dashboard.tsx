'use client';

import * as React from 'react';
import Link from 'next/link';
import {
    TrendingUp, Users, DollarSign, BarChart3,
    UserPlus, ArrowUpRight, AlertTriangle, FileText,
    CheckCircle2, Shield, Briefcase
} from 'lucide-react';
import { AgentPerformanceTable } from '@/components/dashboards/performance-tables';

function KpiCard({ label, value, icon: Icon, color = 'text-slate-100', subtext, href }: {
    label: string; value: string | number; icon: React.ElementType; color?: string; subtext?: string; href?: string;
}) {
    const content = (
        <div className={`bg-slate-900 rounded-xl border border-slate-800 p-5 hover:border-slate-700 transition-all ${href ? 'cursor-pointer group' : ''}`}>
            <div className="flex items-center justify-between mb-3">
                <span className="text-[12px] font-medium text-slate-500 uppercase tracking-wider">{label}</span>
                <Icon className="w-4 h-4 text-slate-600" />
            </div>
            <div className={`text-2xl font-semibold tracking-tight ${color}`}>{value}</div>
            {subtext && <div className="text-[11px] font-medium text-slate-500 mt-1">{subtext}</div>}
        </div>
    );
    return href ? <Link href={href}>{content}</Link> : content;
}

function SnapshotRow({ label, value, color = 'text-slate-200' }: { label: string; value: string | number; color?: string }) {
    return (
        <div className="flex items-center justify-between py-2.5 px-4 border-b border-slate-800/50 last:border-0">
            <span className="text-[13px] text-slate-400">{label}</span>
            <span className={`text-[13px] font-semibold ${color}`}>{value}</span>
        </div>
    );
}

function QuickAction({ label, href, icon: Icon }: { label: string; href: string; icon: React.ElementType }) {
    return (
        <Link href={href} className="flex items-center gap-3 px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-slate-700 hover:bg-slate-800/50 transition-all group">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="text-sm font-medium text-slate-300 group-hover:text-slate-100 transition-colors">{label}</span>
            <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 ml-auto transition-colors" />
        </Link>
    );
}

const fmt = (n: number | undefined) => n !== undefined && n !== null ? `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '$0.00';

export function AgencyOwnerDashboard({ user, data }: { user: any; data: any }) {
    const kpi = data?.kpi_summary || {};
    const admin = data?.admin_metrics;
    const roster = admin?.roster;
    const premiumByAgent = data?.premium_by_agent || [];
    const rankings = data?.performance_rankings || [];
    const attribution = data?.compact_attribution;
    const commSnap = admin?.commission_snapshot;
    const mktSnap = admin?.marketing_snapshot;
    const alerts = admin?.alerts || [];
    const orgName = admin?.active_organization_name || 'Your Agency';

    const hasData = kpi.written_deal_count > 0 || kpi.written_premium > 0 || (roster?.active_agents || 0) > 0;

    if (!hasData) {
        return (
            <div className="space-y-6" data-testid="agency-owner-dashboard-empty">
                <div className="bg-slate-900 rounded-xl border border-slate-800 p-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-5">
                        <Briefcase className="w-8 h-8 text-emerald-400" />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-100 mb-2">Welcome to {orgName}</h2>
                    <p className="text-sm text-slate-400 mb-8 max-w-md mx-auto">
                        No production yet. Start by adding agents to your team — they&apos;ll appear here once they begin writing business.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Link href="/agency/team" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors">
                            <UserPlus className="w-4 h-4" /> Add Agent
                        </Link>
                        <Link href="/clients/new" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-slate-800 text-slate-200 rounded-lg hover:bg-slate-700 transition-colors border border-slate-700">
                            <FileText className="w-4 h-4" /> Add Client
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6" data-testid="agency-owner-dashboard">
            {/* Alerts */}
            {alerts.length > 0 && (
                <div className="space-y-2">
                    {alerts.slice(0, 3).map((alert: any, i: number) => (
                        <Link key={i} href={alert.link_target || '#'} className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
                            alert.type === 'CRITICAL' ? 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40' : 'bg-amber-500/5 border-amber-500/20 hover:border-amber-500/40'
                        }`}>
                            <AlertTriangle className={`w-4 h-4 flex-shrink-0 ${alert.type === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'}`} />
                            <span className={`text-[13px] font-medium ${alert.type === 'CRITICAL' ? 'text-rose-300' : 'text-amber-300'}`}>{alert.message}</span>
                        </Link>
                    ))}
                </div>
            )}

            {/* KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard label="Written Premium" value={fmt(kpi.written_premium)} icon={DollarSign} color="text-emerald-400" />
                <KpiCard label="Sold Deals" value={kpi.written_deal_count || 0} icon={TrendingUp} />
                <KpiCard label="Policies In Force" value={kpi.policies_in_force || 0} icon={Shield} />
                <KpiCard label="Active Agents" value={roster?.active_agents || 0} icon={Users} href="/agency/team" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard label="Agency Gross" value={fmt(kpi.total_agency_gross_commission)} icon={BarChart3} color="text-blue-400" />
                <KpiCard label="Agent Commission" value={fmt(kpi.total_agent_commission)} icon={DollarSign} />
                <KpiCard label="Net Override" value={fmt(kpi.total_agency_override)} icon={TrendingUp} color={kpi.total_agency_override < 0 ? 'text-rose-400' : 'text-emerald-400'} />
                <KpiCard label="Chargebacks" value={kpi.chargeback_count || 0} icon={AlertTriangle} color={kpi.chargeback_count > 0 ? 'text-rose-400' : 'text-slate-400'} />
            </div>

            {/* Quick Actions + Commission Snapshot */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                    <h3 className="text-[15px] font-semibold text-slate-200 mb-4 tracking-tight">Quick Actions</h3>
                    <div className="space-y-2">
                        <QuickAction label="Add Agent / Invite Team Member" href="/agency/team" icon={UserPlus} />
                        <QuickAction label="Add Client" href="/clients/new" icon={FileText} />
                        <QuickAction label="View Book of Business" href="/clients" icon={Briefcase} />
                        <QuickAction label="View Leaderboard" href="/leaderboards" icon={BarChart3} />
                    </div>
                </div>

                {commSnap && (
                    <div>
                        <h3 className="text-[15px] font-semibold text-slate-200 mb-4 tracking-tight">Commission Snapshot</h3>
                        <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                            <SnapshotRow label="Needs Review" value={commSnap.needs_review_count || 0} color={commSnap.needs_review_count > 0 ? 'text-amber-400' : 'text-slate-400'} />
                            <SnapshotRow label="Pending Commission" value={fmt(commSnap.pending_commission)} />
                            <SnapshotRow label="Paid Commission" value={fmt(commSnap.paid_commission)} color="text-emerald-400" />
                            <SnapshotRow label="Chargeback Amount" value={fmt(commSnap.chargeback_amount)} color={commSnap.chargeback_amount > 0 ? 'text-rose-400' : 'text-slate-400'} />
                        </div>
                    </div>
                )}
            </div>

            {/* Marketing Snapshot */}
            {mktSnap && (mktSnap.total_spend > 0 || mktSnap.total_calls > 0) && (
                <div>
                    <h3 className="text-[15px] font-semibold text-slate-200 mb-4 tracking-tight">Marketing Performance</h3>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <KpiCard label="Total Spend" value={fmt(mktSnap.total_spend)} icon={DollarSign} />
                        <KpiCard label="Total Calls" value={mktSnap.total_calls || 0} icon={BarChart3} />
                        <KpiCard label="Qualified Calls" value={mktSnap.qualified_calls || 0} icon={CheckCircle2} />
                        <KpiCard label="CPA" value={mktSnap.deals > 0 ? fmt(mktSnap.total_spend / mktSnap.deals) : 'N/A'} icon={TrendingUp} />
                    </div>
                </div>
            )}

            {/* Agent Performance Table */}
            {rankings.length > 0 && (
                <div>
                    <h3 className="text-[15px] font-semibold text-slate-200 mb-4 tracking-tight">Agent Performance</h3>
                    <AgentPerformanceTable />
                </div>
            )}

            {/* Premium by Agent */}
            {premiumByAgent.length > 0 && !rankings.length && (
                <div>
                    <h3 className="text-[15px] font-semibold text-slate-200 mb-4 tracking-tight">Premium by Agent</h3>
                    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                        <div className="grid grid-cols-4 gap-4 px-4 py-3 border-b border-slate-800 bg-slate-950/40">
                            <span className="text-[11px] font-medium text-slate-500 uppercase">Agent</span>
                            <span className="text-[11px] font-medium text-slate-500 uppercase text-right">Deals</span>
                            <span className="text-[11px] font-medium text-slate-500 uppercase text-right">Premium</span>
                            <span className="text-[11px] font-medium text-slate-500 uppercase text-right">Commission</span>
                        </div>
                        {premiumByAgent.slice(0, 10).map((agent: any, i: number) => (
                            <div key={i} className="grid grid-cols-4 gap-4 px-4 py-3 border-b border-slate-800/50 last:border-0 hover:bg-slate-800/30 transition-colors">
                                <span className="text-[13px] font-medium text-slate-200 truncate">{agent.agent_name || 'Unknown'}</span>
                                <span className="text-[13px] text-slate-300 text-right">{agent.deal_count || 0}</span>
                                <span className="text-[13px] text-slate-300 text-right">{fmt(agent.total_premium)}</span>
                                <span className="text-[13px] text-emerald-400 text-right">{fmt(agent.total_commission)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Roster Summary */}
            {roster && (
                <div>
                    <h3 className="text-[15px] font-semibold text-slate-200 mb-4 tracking-tight">Team Summary</h3>
                    <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                        <SnapshotRow label="Active Agents" value={roster.active_agents || 0} />
                        <SnapshotRow label="Inactive Agents" value={roster.inactive_agents || 0} color={roster.inactive_agents > 0 ? 'text-amber-400' : 'text-slate-400'} />
                        <SnapshotRow label="Managers" value={roster.managers || 0} />
                        <SnapshotRow label="New This Month" value={roster.new_agents_mtd || 0} color="text-emerald-400" />
                    </div>
                </div>
            )}
        </div>
    );
}
