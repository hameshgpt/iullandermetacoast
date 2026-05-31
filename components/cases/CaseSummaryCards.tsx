'use client';

import { AlertCircle, Clock, CheckCircle2, FileText, Activity } from 'lucide-react';

interface Metrics {
    total_active: string | number;
    needs_agent_action: string | number;
    needs_ops_action: string | number;
    awaiting_placement: string | number;
    placed: string | number;
    awaiting_underwriting: string | number;
    open_requirements: string | number;
    recently_updated: string | number;
    stale: string | number;
}

export function CaseSummaryCards({ metrics }: { metrics: Metrics | null }) {
    if (!metrics) return null;

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Needs Agent Action</h3>
                    <AlertCircle className="h-4 w-4 text-rose-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.needs_agent_action}</div>
                    <p className="text-xs text-muted-foreground">Cases requiring your attention</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Needs Ops Action</h3>
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.needs_ops_action}</div>
                    <p className="text-xs text-muted-foreground">Pending internal back-office</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Open Requirements</h3>
                    <FileText className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.open_requirements}</div>
                    <p className="text-xs text-muted-foreground">Cases with missing docs</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Awaiting Underwriting</h3>
                    <Clock className="h-4 w-4 text-blue-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.awaiting_underwriting}</div>
                    <p className="text-xs text-muted-foreground">Pending carrier review</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Awaiting Placement</h3>
                    <Activity className="h-4 w-4 text-purple-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.awaiting_placement}</div>
                    <p className="text-xs text-muted-foreground">Issued but not placed</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Recently Updated</h3>
                    <Clock className="h-4 w-4 text-emerald-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.recently_updated}</div>
                    <p className="text-xs text-muted-foreground">Updated in last 7 days</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Stale Cases</h3>
                    <Clock className="h-4 w-4 text-slate-400" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.stale}</div>
                    <p className="text-xs text-muted-foreground">No update in 30+ days</p>
                </div>
            </div>
            <div className="border rounded-xl bg-slate-900 shadow-xl p-4">
                <div className="flex flex-row items-center justify-between pb-2">
                    <h3 className="text-sm font-medium">Placed</h3>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </div>
                <div>
                    <div className="text-2xl font-bold">{metrics.placed}</div>
                    <p className="text-xs text-muted-foreground">Successfully placed cases</p>
                </div>
            </div>
        </div>
    );
}
