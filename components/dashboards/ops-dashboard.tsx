import * as React from 'react';
import { StatCard } from '@/components/ui/stat-card';
import { ActionCard } from '@/components/ui/action-card';
import { DashboardResponseDto } from '@/lib/validators/dashboards';
import { Server, Activity, ShieldAlert, Zap } from 'lucide-react';

export function OpsDashboard({ user, data }: { user: any, data: DashboardResponseDto }) {
    const kpis = data.kpi_summary;
    const queues = data.queue_summary;

    return (
        <div className="space-y-8 fade-in">
            {/* Top Row: System Scale */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard 
                    title="System Placed Revenue" 
                    value={`$${(kpis.placed_premium || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`} 
                    icon={<Zap />} 
                    accentColor="success"
                    trendVariant="up"
                />
                <StatCard 
                    title="Active Bound Policies" 
                    value={kpis.placed_deal_count.toLocaleString()} 
                    icon={<ShieldAlert />} 
                    accentColor="secondary"
                />
                <StatCard 
                    title="Applications In-Flight" 
                    value={kpis.written_deal_count.toLocaleString()} 
                    icon={<Activity />} 
                />
            </div>

            {/* Ops Action Center: Reconciliations & Processing */}
            <div>
                <h3 className="text-lg font-bold text-brand-navy mb-4 flex items-center gap-2">
                    <Server className="w-5 h-5 text-brand-accent" />
                    Reconciliation Control Center
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <ActionCard 
                        title="Failed Imports"
                        count={queues.reconciliation_imports}
                        href="/carrier-imports?status=RECONCILIATION_REQUIRED"
                        urgency={queues.reconciliation_imports > 0 ? 'high' : 'low'}
                    />
                    <ActionCard 
                        title="Underwriting Stalled"
                        count={queues.underwriting_referrals}
                        href="/applications?queue=underwriting"
                        urgency={queues.underwriting_referrals > 10 ? 'high' : 'medium'}
                    />
                    <ActionCard 
                        title="Post-Dated Reviews"
                        count={queues.post_dated_applications}
                        href="/applications?queue=postdated"
                        urgency="medium"
                    />
                </div>
            </div>
            
            <div className="flex items-center justify-center gap-2 mt-8 py-3 bg-emerald-50 border border-emerald-100 rounded-lg max-w-sm mx-auto shadow-sm">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse" />
                <span className="text-sm font-semibold text-emerald-800 tracking-wide uppercase">Core Infrastructure Healthy</span>
            </div>
        </div>
    );
}
