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
import { PageHeader } from '@/components/ui/page-header';

function SectionHeading({ icon: Icon, title }: { icon: any, title: string }) {
    return (
        <div className="flex items-center justify-between mb-5 px-1">
            <div className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 text-slate-400" />
                <h3 className="text-[11px] font-black text-slate-800 tracking-widest uppercase">{title}</h3>
            </div>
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
        let colorClass = 'text-slate-500 bg-slate-100 border-slate-200';
        let Icon = Target;
        
        if (isPositive) {
            colorClass = inverse ? 'text-rose-700 bg-rose-50 border-rose-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200';
            Icon = TrendingUp;
        } else if (isNegative) {
            colorClass = inverse ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-rose-700 bg-rose-50 border-rose-200';
            Icon = TrendingDown;
        }

        const valueStr = isPercent ? `${Math.abs(delta).toFixed(1)}%` : `$${Math.abs(delta).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

        return (
            <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-widest shadow-sm ${colorClass}`}>
                <Icon className="w-3 h-3" />
                <span>{isPositive ? '+' : isNegative ? '-' : ''}{valueStr} vs prior</span>
            </div>
        );
    };

    return (
        <div className="pt-6 pb-12 max-w-7xl mx-auto space-y-6 fade-in" data-testid="revenue-intelligence-page">
            <PageHeader
                title="Revenue Intelligence"
                description="Business financial distribution, profitability tracking, and margin analysis."
            />

            {/* KPIs & Trend Block */}
            <section>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="col-span-1 flex flex-col gap-2">
                        <StatCard 
                            title="Expected Agency Gross" 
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
                            title="Expected Agent Comm" 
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
                            title="Expected Net Override" 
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
                    <div className="bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-700">
                                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                                    <tr>
                                        <th className="px-4 py-2.5">Carrier</th>
                                        <th className="px-4 py-2.5 text-right">Written Premium</th>
                                        <th className="px-4 py-2.5 text-right">Agency Gross</th>
                                        <th className="px-4 py-2.5 text-right text-brand-navy">Net Override</th>
                                        <th className="px-4 py-2.5 text-right text-emerald-600">Margin</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {carriers.map((c: any) => (
                                        <tr key={c.carrier_id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100 last:border-0">
                                            <td className="px-4 py-2 font-bold text-slate-900">{c.carrier_name}</td>
                                            <td className="px-4 py-2 text-right font-mono text-[11px] font-medium text-slate-400">${(c.premium || 0).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-right font-mono text-[11px] font-medium text-slate-500 border-l border-slate-50">${(c.agency_gross_commission || 0).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-right font-mono text-xs font-bold text-brand-navy bg-slate-50/50">${(c.net_override || 0).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-right font-mono text-[10px] font-black tracking-widest text-emerald-600 border-l border-slate-50 border-r border-slate-50">{(c.margin_pct || 0).toFixed(1)}%</td>
                                        </tr>
                                    ))}
                                    {carriers.length === 0 && <tr><td colSpan={5} className="px-6 py-8"><EmptyState title="No Carriers" description="No active carrier data available for this range." /></td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>

                {/* Products Table */}
                <section>
                    <SectionHeading icon={Package} title="Product Margins" />
                    <div className="bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle text-slate-700">
                                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                                    <tr>
                                        <th className="px-4 py-2.5">CRM Product</th>
                                        <th className="px-4 py-2.5 text-right">Written Premium</th>
                                        <th className="px-4 py-2.5 text-right">Agent Comm.</th>
                                        <th className="px-4 py-2.5 text-right text-brand-navy">Net Override</th>
                                        <th className="px-4 py-2.5 text-right text-emerald-600">Margin</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {products.map((p: any) => (
                                        <tr key={p.crm_product_type} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100 last:border-0">
                                            <td className="px-4 py-2 font-mono text-[10px] uppercase font-black tracking-widest text-slate-800">{p.crm_product_type}</td>
                                            <td className="px-4 py-2 text-right font-mono text-[11px] font-medium text-slate-400">${(p.premium || 0).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-right font-mono text-[11px] font-medium text-slate-500 border-l border-slate-50">${(p.agent_commission || 0).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-right font-mono text-xs font-bold text-brand-navy bg-slate-50/50">${(p.net_override || 0).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-right font-mono text-[10px] font-black tracking-widest text-emerald-600 border-l border-slate-50 border-r border-slate-50">{(p.margin_pct || 0).toFixed(1)}%</td>
                                        </tr>
                                    ))}
                                    {products.length === 0 && <tr><td colSpan={5} className="px-6 py-8"><EmptyState title="No Products" description="No active product data available for this range." /></td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            </div>

            {/* Agent Table */}
            <section>
                <SectionHeading icon={Users} title="Agent Profitability Ledger" />
                <div className="bg-white rounded-md shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle text-slate-700">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                                <tr>
                                    <th className="px-4 py-2.5">Agent</th>
                                    <th className="px-4 py-2.5 text-right">Written Premium</th>
                                    <th className="px-4 py-2.5 text-right">Agent Comm.</th>
                                    <th className="px-4 py-2.5 text-right text-brand-navy">Net Override</th>
                                    <th className="px-4 py-2.5 text-right text-emerald-600">Margin</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {agents.map((ag: any) => (
                                    <tr key={ag.agent_id} className="hover:bg-slate-50/60 transition-colors border-b border-slate-100 last:border-0">
                                        <td className="px-4 py-2 font-bold text-slate-900">{ag.agent_name}</td>
                                        <td className="px-4 py-2 text-right font-mono text-[11px] font-medium text-slate-400">${(ag.premium || 0).toLocaleString()}</td>
                                        <td className="px-4 py-2 text-right font-mono text-[11px] font-medium text-slate-500 border-l border-slate-50">${(ag.agent_commission || 0).toLocaleString()}</td>
                                        <td className="px-4 py-2 text-right font-mono text-xs font-bold text-brand-navy border-l border-slate-50 bg-slate-50/50">${(ag.net_override || 0).toLocaleString()}</td>
                                        <td className="px-4 py-2 text-right font-mono text-[10px] font-black tracking-widest text-emerald-600 border-l border-slate-50 border-r border-slate-50">{(ag.margin_pct || 0).toFixed(1)}%</td>
                                    </tr>
                                ))}
                                {agents.length === 0 && <tr><td colSpan={5} className="px-6 py-8"><EmptyState title="No Agents" description="No active agent ledger data available for this range." /></td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>
        </div>
    );
}
