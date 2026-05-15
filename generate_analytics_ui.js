const fs = require('fs');
const path = require('path');

function write(filePath, content) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, content.trim() + '\\n');
}

// AnalyticsFilters
write('components/analytics/AnalyticsFilters.tsx', `
'use client';
import { useState } from 'react';
import { Search } from 'lucide-react';

export function AnalyticsFilters({ onFilterChange }: { onFilterChange: (filters: any) => void }) {
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    const handleApply = () => {
        onFilterChange({ date_from: dateFrom, date_to: dateTo });
    };

    return (
        <div className="bg-white p-4 rounded-xl border flex flex-wrap items-center gap-4 text-sm mb-6">
            <span className="font-medium text-slate-700 flex items-center gap-2"><Search className="w-4 h-4"/> Filters:</span>
            <div className="flex items-center gap-2">
                <label className="text-slate-500">From:</label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="border rounded px-2 py-1" />
            </div>
            <div className="flex items-center gap-2">
                <label className="text-slate-500">To:</label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="border rounded px-2 py-1" />
            </div>
            <button onClick={handleApply} className="bg-slate-900 text-white px-4 py-1.5 rounded-md font-medium hover:bg-slate-800 transition-colors">Apply</button>
        </div>
    );
}
`);

// ExecutiveOverviewCards
write('components/analytics/ExecutiveOverviewCards.tsx', `
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function ExecutiveOverviewCards({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(\`\${baseUrl}/overview?\${params}\`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">Active Pipeline</div>
                <div className="text-3xl font-bold">{data.active_pipeline_count}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">In Underwriting</div>
                <div className="text-3xl font-bold">{data.underwriting_count}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">Action Required</div>
                <div className="text-3xl font-bold text-amber-600">{data.action_required_count}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium mb-1">Stale (>14d)</div>
                <div className="text-3xl font-bold text-rose-600">{data.stale_case_count}</div>
            </div>
        </div>
    );
}
`);

// PipelineForecastTable
write('components/analytics/PipelineForecastTable.tsx', `
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function PipelineForecastTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(\`\${baseUrl}/pipeline?\${params}\`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-50 font-semibold">Pipeline Forecast</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Status Bucket</th><th className="px-4 py-2 text-right">Case Count</th><th className="px-4 py-2 text-right">Total Expected Premium</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.buckets?.map((b:any, i:number) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{b.status_bucket}</td>
                            <td className="px-4 py-3 text-right">{b.count}</td>
                            <td className="px-4 py-3 text-right font-medium">\${parseFloat(b.total_premium || '0').toLocaleString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
`);

// AgingRiskTable
write('components/analytics/AgingRiskTable.tsx', `
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function AgingRiskTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(\`\${baseUrl}/risk?\${params}\`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-rose-50/50 font-semibold text-rose-900 flex justify-between">
                <span>Top Risk / Aging Cases</span>
                <span className="text-sm font-normal text-rose-600 border border-rose-200 bg-white px-2 py-0.5 rounded-full">
                    Aged Reqs: {data?.aggregate_counts?.aged_requirement} | Overdue Tasks: {data?.aggregate_counts?.overdue_task} | Severe Stale: {data?.aggregate_counts?.severe_stale}
                </span>
            </div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Case Info</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Last Update</th><th className="px-4 py-2">Deterministic Risk Reason</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.cases?.map((c:any) => (
                        <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                                <div className="font-medium">{c.client_first_name} {c.client_last_name}</div>
                                <div className="text-xs text-slate-500">Agent: {c.agent_first_name} {c.agent_last_name}</div>
                            </td>
                            <td className="px-4 py-3"><Badge variant="neutral">{c.carrier_status_normalized}</Badge></td>
                            <td className="px-4 py-3">{new Date(c.last_carrier_update_at).toLocaleDateString()}</td>
                            <td className="px-4 py-3 font-medium text-rose-600">{c.primary_risk_reason}</td>
                        </tr>
                    ))}
                    {!data?.cases?.length && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No risky cases found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
`);

// CapacityPlanningTable
write('components/analytics/CapacityPlanningTable.tsx', `
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function CapacityPlanningTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(\`\${baseUrl}/capacity?\${params}\`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-50 font-semibold">Agent Workload & Capacity</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Agent</th><th className="px-4 py-2 text-right">Active Cases</th><th className="px-4 py-2 text-right">Needs Action</th><th className="px-4 py-2 text-right">Open Reqs</th><th className="px-4 py-2 text-right">Overdue Tasks</th><th className="px-4 py-2 text-right">Stale Cases</th><th className="px-4 py-2 text-right bg-slate-100">Workload Index</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data?.agents?.map((a:any) => (
                        <tr key={a.agent_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{a.first_name} {a.last_name}</td>
                            <td className="px-4 py-3 text-right">{a.active_cases}</td>
                            <td className="px-4 py-3 text-right text-amber-600">{a.needs_action_cases}</td>
                            <td className="px-4 py-3 text-right">{a.open_requirements}</td>
                            <td className="px-4 py-3 text-right text-rose-600">{a.overdue_tasks}</td>
                            <td className="px-4 py-3 text-right">{a.stale_cases}</td>
                            <td className="px-4 py-3 text-right font-bold bg-slate-50">{a.workload_index}</td>
                        </tr>
                    ))}
                    {!data?.agents?.length && <tr><td colSpan={7} className="p-6 text-center text-slate-500">No agent data found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
`);

// CashVisibilityCards
write('components/analytics/CashVisibilityCards.tsx', `
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function CashVisibilityCards({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        fetch(\`\${baseUrl}/cash?\${params}\`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data) return null;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-5 rounded-xl border shadow-sm border-emerald-100 bg-emerald-50/30">
                <div className="text-sm text-emerald-800 font-medium mb-1">Approved Unpaid Exposure</div>
                <div className="text-2xl font-bold text-emerald-900">\${data.approved_unpaid_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm border-amber-100 bg-amber-50/30">
                <div className="text-sm text-amber-800 font-medium mb-1">Partial Unpaid Exposure</div>
                <div className="text-2xl font-bold text-amber-900">\${data.partial_unpaid_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border shadow-sm border-rose-100 bg-rose-50/30">
                <div className="text-sm text-rose-800 font-medium mb-1">Variance / Reconciling</div>
                <div className="text-2xl font-bold text-rose-900">\${data.variance_reconciling_exposure.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900 p-5 rounded-xl shadow-sm text-white">
                <div className="text-sm text-slate-300 font-medium mb-1">Recent Disbursements (30d)</div>
                <div className="text-2xl font-bold">\${data.recent_disbursement_volume_30d.toLocaleString()}</div>
            </div>
        </div>
    );
}
`);

// AgencyRollupTable
write('components/analytics/AgencyRollupTable.tsx', `
'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export function AgencyRollupTable({ baseUrl, filters }: { baseUrl: string, filters: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams(filters).toString();
        // Fallback for agency route where agencies endpoint might not exist explicitly
        fetch(\`\${baseUrl}/agencies?\${params}\`)
            .then(res => res.json())
            .then(d => { if (d.ok) setData(d.data); setLoading(false); })
            .catch(() => setLoading(false));
    }, [baseUrl, filters]);

    if (loading) return <div className="p-6 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
    if (!data?.agencies) return null;

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden mb-6">
            <div className="p-4 border-b bg-slate-50 font-semibold">Agency Rollup</div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/50 text-slate-500 border-b">
                    <tr><th className="px-4 py-2">Organization</th><th className="px-4 py-2 text-right">Active Cases</th><th className="px-4 py-2 text-right">Needs Action</th><th className="px-4 py-2 text-right">Stale Cases</th></tr>
                </thead>
                <tbody className="divide-y">
                    {data.agencies.map((a:any) => (
                        <tr key={a.organization_id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{a.organization_name || 'System / Direct'}</td>
                            <td className="px-4 py-3 text-right">{a.active_cases}</td>
                            <td className="px-4 py-3 text-right text-amber-600">{a.needs_action_cases}</td>
                            <td className="px-4 py-3 text-right text-rose-600">{a.stale_cases}</td>
                        </tr>
                    ))}
                    {!data.agencies.length && <tr><td colSpan={4} className="p-6 text-center text-slate-500">No agency data found.</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
`);

// Admin Analytics Page
write('app/(dashboard)/admin/analytics/page.tsx', `
'use client';
import { useState } from 'react';
import { AnalyticsFilters } from '@/components/analytics/AnalyticsFilters';
import { ExecutiveOverviewCards } from '@/components/analytics/ExecutiveOverviewCards';
import { PipelineForecastTable } from '@/components/analytics/PipelineForecastTable';
import { AgingRiskTable } from '@/components/analytics/AgingRiskTable';
import { CapacityPlanningTable } from '@/components/analytics/CapacityPlanningTable';
import { CashVisibilityCards } from '@/components/analytics/CashVisibilityCards';
import { AgencyRollupTable } from '@/components/analytics/AgencyRollupTable';

export default function AdminAnalyticsPage() {
    const [filters, setFilters] = useState({});
    const baseUrl = '/api/admin/analytics';

    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Global Management Analytics</h1>
                <p className="text-muted-foreground mt-2">Executive oversight, pipeline forecasting, and operational capacity across all agencies.</p>
            </div>
            
            <AnalyticsFilters onFilterChange={setFilters} />
            
            <ExecutiveOverviewCards baseUrl={baseUrl} filters={filters} />
            <CashVisibilityCards baseUrl={baseUrl} filters={filters} />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PipelineForecastTable baseUrl={baseUrl} filters={filters} />
                <AgencyRollupTable baseUrl={baseUrl} filters={filters} />
            </div>
            
            <AgingRiskTable baseUrl={baseUrl} filters={filters} />
            <CapacityPlanningTable baseUrl={baseUrl} filters={filters} />
        </div>
    );
}
`);

// Agency Analytics Page
write('app/(dashboard)/agency/analytics/page.tsx', `
'use client';
import { useState } from 'react';
import { AnalyticsFilters } from '@/components/analytics/AnalyticsFilters';
import { ExecutiveOverviewCards } from '@/components/analytics/ExecutiveOverviewCards';
import { PipelineForecastTable } from '@/components/analytics/PipelineForecastTable';
import { AgingRiskTable } from '@/components/analytics/AgingRiskTable';
import { CapacityPlanningTable } from '@/components/analytics/CapacityPlanningTable';
import { CashVisibilityCards } from '@/components/analytics/CashVisibilityCards';

export default function AgencyAnalyticsPage() {
    const [filters, setFilters] = useState({});
    const baseUrl = '/api/agency/analytics';

    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Agency Management Analytics</h1>
                <p className="text-muted-foreground mt-2">Pipeline forecasting and operational capacity for your organization.</p>
            </div>
            
            <AnalyticsFilters onFilterChange={setFilters} />
            
            <ExecutiveOverviewCards baseUrl={baseUrl} filters={filters} />
            <CashVisibilityCards baseUrl={baseUrl} filters={filters} />
            
            <PipelineForecastTable baseUrl={baseUrl} filters={filters} />
            <AgingRiskTable baseUrl={baseUrl} filters={filters} />
            <CapacityPlanningTable baseUrl={baseUrl} filters={filters} />
        </div>
    );
}
`);

console.log('UI Components and Pages generated successfully');
