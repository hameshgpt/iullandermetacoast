'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { useUser } from '@/hooks/use-user';
import { StatCard } from '@/components/ui/stat-card';
import { Banknote, TrendingUp, TrendingDown, Target, Building2, Package, Users } from 'lucide-react';
import { LoadingPulse } from '@/components/ui/loading-pulse';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';

function SectionHeading({ icon: Icon, title }: { icon: any, title: string }) {
    return (
        <div className="flex items-center gap-3 mb-5">
            <div className="p-2 rounded-lg bg-brand-navy/5">
                <Icon className="w-5 h-5 text-brand-navy" />
            </div>
            <h3 className="text-lg font-extrabold text-brand-navy tracking-tight uppercase">{title}</h3>
            <div className="flex-1 h-px bg-slate-200 ml-2" />
        </div>
    );
}

export default function RevenueIntelligencePage() {
    const { data: user, isLoading: isUserLoading } = useUser();

    const { data: response, isLoading, isError } = useQuery({
        queryKey: ['admin-revenue-intelligence'],
        queryFn: () => apiClient<any>('/api/admin/revenue-intelligence?dateRange=mtd'),
        enabled: !!user && (user.role === 'ADMIN' || user.role === 'OPS')
    });

    if (isUserLoading || isLoading) {
        return <LoadingPulse rows={4} label="Calculating Revenue Matrix..." />;
    }

    if (isError || !user || !response?.data) {
        return (
            <div className="w-full py-16">
                <ErrorState title="Revenue Matrix Unavailable" message="Failed to load revenue intelligence data." />
            </div>
        );
    }

    const { kpis, trend, carriers, products, agents } = response.data;

    const renderTrendIndicator = (delta: number, isPercent = false, inverse = false) => {
        const isPositive = delta > 0;
        const isNegative = delta < 0;
        let colorClass = 'text-slate-400';
        let Icon = Target;
        
        if (isPositive) {
            colorClass = inverse ? 'text-rose-600' : 'text-emerald-600';
            Icon = TrendingUp;
        } else if (isNegative) {
            colorClass = inverse ? 'text-emerald-600' : 'text-rose-600';
            Icon = TrendingDown;
        }

        const valueStr = isPercent ? `${Math.abs(delta).toFixed(1)}%` : `$${Math.abs(delta).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

        return (
            <div className={`flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider ${colorClass}`}>
                <Icon className="w-3 h-3" />
                <span>{isPositive ? '+' : isNegative ? '-' : ''}{valueStr} vs prior month</span>
            </div>
        );
    };

    return (
        <div className="py-6 max-w-7xl mx-auto space-y-10 fade-in" data-testid="revenue-intelligence-page">
            <div className="mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 border-b-4 border-brand-navy inline-block pb-1">
                    Revenue Intelligence
                </h1>
                <p className="text-sm text-slate-500 mt-2 font-medium">Business financial distribution, profitability tracking, and margin analysis.</p>
            </div>

            {/* KPIs & Trend Block */}
            <section>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Total Agency Gross" 
                            value={`$${(kpis.total_agency_gross_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<Banknote />} 
                            accentColor="primary"
                        />
                        <div className="px-4 pb-2">
                            {renderTrendIndicator(trend.delta_gross)}
                        </div>
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Total Agent Comm" 
                            value={`$${(kpis.total_agent_commission || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<Users />} 
                            accentColor="secondary"
                        />
                         <div className="px-4 pb-2">
                             {/* Delta agent comp inverse? More cost = bad margin? We'll leave it green for now, just informative */}
                            {renderTrendIndicator(trend.current_month_gross - trend.prior_month_gross)} 
                        </div>
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Total Net Override" 
                            value={`$${(kpis.total_net_override || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                            icon={<Target />} 
                            accentColor="success"
                        />
                        <div className="px-4 pb-2">
                            {renderTrendIndicator(trend.delta_override)}
                        </div>
                    </div>
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Profit Margin %" 
                            value={`${(kpis.profit_margin_pct || 0).toFixed(1)}%`} 
                            icon={<TrendingUp />} 
                            accentColor="success"
                        />
                        <div className="px-4 pb-2">
                            {renderTrendIndicator(trend.delta_margin, true)}
                        </div>
                    </div>
                </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Carrier Table */}
                <section>
                    <SectionHeading icon={Building2} title="Carrier Margins" />
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-600">
                                <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="px-5 py-3">Carrier</th>
                                        <th className="px-5 py-3 text-right">Written Premium</th>
                                        <th className="px-5 py-3 text-right">Agency Gross</th>
                                        <th className="px-5 py-3 text-right text-brand-navy">Net Override</th>
                                        <th className="px-5 py-3 text-right text-emerald-600">Margin</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {carriers.map((c: any) => (
                                        <tr key={c.carrier_id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-5 py-3 font-semibold text-slate-900">{c.carrier_name}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs text-slate-500">$\{(c.premium || 0).toLocaleString()}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs">${(c.agency_gross_commission || 0).toLocaleString()}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs font-bold text-brand-navy">$\{(c.net_override || 0).toLocaleString()}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs font-bold text-emerald-600">{(c.margin_pct || 0).toFixed(1)}%</td>
                                        </tr>
                                    ))}
                                    {carriers.length === 0 && <tr><td colSpan={5} className="px-5 py-6"><EmptyState title="No Carriers" description="No active carrier data available for this range." /></td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                {/* Products Table */}
                <section>
                    <SectionHeading icon={Package} title="Product Margins" />
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-600">
                                <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="px-5 py-3">CRM Product</th>
                                        <th className="px-5 py-3 text-right">Written Premium</th>
                                        <th className="px-5 py-3 text-right">Agent Comm.</th>
                                        <th className="px-5 py-3 text-right text-brand-navy">Net Override</th>
                                        <th className="px-5 py-3 text-right text-emerald-600">Margin</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {products.map((p: any) => (
                                        <tr key={p.crm_product_type} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-5 py-3 font-mono text-xs font-bold text-slate-900">{p.crm_product_type}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs text-slate-500">$\{(p.premium || 0).toLocaleString()}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs">$\{(p.agent_commission || 0).toLocaleString()}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs font-bold text-brand-navy">$\{(p.net_override || 0).toLocaleString()}</td>
                                            <td className="px-5 py-3 text-right font-mono text-xs font-bold text-emerald-600">{(p.margin_pct || 0).toFixed(1)}%</td>
                                        </tr>
                                    ))}
                                    {products.length === 0 && <tr><td colSpan={5} className="px-5 py-6"><EmptyState title="No Products" description="No active product data available for this range." /></td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            </div>

            {/* Agent Table */}
            <section>
                <SectionHeading icon={Users} title="Agent Profitability Ledger" />
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle text-slate-600">
                            <thead className="text-[10px] text-slate-400 uppercase bg-slate-50 border-b border-slate-100">
                                <tr>
                                    <th className="px-5 py-3">Agent</th>
                                    <th className="px-5 py-3 text-right">Written Premium</th>
                                    <th className="px-5 py-3 text-right">Agent Comm.</th>
                                    <th className="px-5 py-3 text-right text-brand-navy">Net Override</th>
                                    <th className="px-5 py-3 text-right text-emerald-600">Margin</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {agents.map((ag: any) => (
                                    <tr key={ag.agent_id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-5 py-4 font-semibold text-brand-navy">{ag.agent_name}</td>
                                        <td className="px-5 py-4 text-right font-mono text-xs text-slate-500">$\{(ag.premium || 0).toLocaleString()}</td>
                                        <td className="px-5 py-4 text-right font-mono text-xs">$\{(ag.agent_commission || 0).toLocaleString()}</td>
                                        <td className="px-5 py-4 text-right font-mono text-xs font-bold text-brand-navy">$\{(ag.net_override || 0).toLocaleString()}</td>
                                        <td className="px-5 py-4 text-right font-mono text-xs font-bold text-emerald-600">{(ag.margin_pct || 0).toFixed(1)}%</td>
                                    </tr>
                                ))}
                                {agents.length === 0 && <tr><td colSpan={5} className="px-5 py-6"><EmptyState title="No Agents" description="No active agent ledger data available for this range." /></td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>
        </div>
    );
}
