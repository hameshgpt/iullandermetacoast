const fs = require('fs');
const path = require('path');

const components = {
    'PersistencySummaryCards.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencySummaryCards({ scope = 'admin' }: { scope?: 'admin' | 'agency' | 'agent' }) {
    const [data, setData] = useState<any>(null);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/\${scope}/persistency/summary\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data));
    }, [searchParams, scope]);

    if (!data) return <div className="h-24 bg-slate-50 border rounded-xl animate-pulse"></div>;

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-4 rounded-xl border shadow-sm">
                <div className="text-sm text-slate-500 font-medium">Total Issued</div>
                <div className="text-2xl font-bold text-slate-900">{data.total_policies || 0}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border shadow-sm">
                <div className="text-sm text-emerald-600 font-medium">Active In-Force</div>
                <div className="text-2xl font-bold text-emerald-700">{data.active_in_force || 0}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border shadow-sm">
                <div className="text-sm text-rose-600 font-medium">Early Lapses (&lt; 90 Days)</div>
                <div className="text-2xl font-bold text-rose-700">{data.early_lapse || 0}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border shadow-sm">
                <div className="text-sm text-amber-600 font-medium">Total Lost</div>
                <div className="text-2xl font-bold text-amber-700">{data.total_lost || 0}</div>
            </div>
        </div>
    );
}
`,
    'PersistencyCohortTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencyCohortTable({ scope = 'admin' }: { scope?: 'admin' | 'agency' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/\${scope}/persistency/cohorts\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Persistency Cohorts (By Issue Month)</h3></div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-white text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Cohort Month</th>
                            <th className="px-4 py-3 font-medium">Issued</th>
                            <th className="px-4 py-3 font-medium">30-Day</th>
                            <th className="px-4 py-3 font-medium">60-Day</th>
                            <th className="px-4 py-3 font-medium">90-Day</th>
                            <th className="px-4 py-3 font-medium">6-Month</th>
                            <th className="px-4 py-3 font-medium">13-Month</th>
                            <th className="px-4 py-3 font-medium">25-Month</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                                <td className="px-4 py-3 font-medium text-slate-900">{new Date(row.cohort_month).toLocaleString('default', { month: 'short', year: 'numeric' })}</td>
                                <td className="px-4 py-3">{row.issued_count}</td>
                                <td className="px-4 py-3">{row.perc_30d ? \`\${row.perc_30d}%\` : '-'} <span className="text-xs text-slate-400">({row.retained_30d}/{row.eligible_30d})</span></td>
                                <td className="px-4 py-3">{row.perc_60d ? \`\${row.perc_60d}%\` : '-'} <span className="text-xs text-slate-400">({row.retained_60d}/{row.eligible_60d})</span></td>
                                <td className="px-4 py-3">{row.perc_90d ? \`\${row.perc_90d}%\` : '-'} <span className="text-xs text-slate-400">({row.retained_90d}/{row.eligible_90d})</span></td>
                                <td className="px-4 py-3">{row.perc_6m ? \`\${row.perc_6m}%\` : '-'} <span className="text-xs text-slate-400">({row.retained_6m}/{row.eligible_6m})</span></td>
                                <td className="px-4 py-3">{row.perc_13m ? \`\${row.perc_13m}%\` : '-'} <span className="text-xs text-slate-400">({row.retained_13m}/{row.eligible_13m})</span></td>
                                <td className="px-4 py-3">{row.perc_25m ? \`\${row.perc_25m}%\` : '-'} <span className="text-xs text-slate-400">({row.retained_25m}/{row.eligible_25m})</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
`,
    'PersistencyByAgentTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencyByAgentTable({ scope = 'admin' }: { scope?: 'admin' | 'agency' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/\${scope}/persistency/agents\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Persistency by Agent</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-white text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Agent Name</th>
                        <th className="px-4 py-3 font-medium">Issued Policies</th>
                        <th className="px-4 py-3 font-medium">Active In-Force</th>
                        <th className="px-4 py-3 font-medium text-rose-600">Early Lapses</th>
                        <th className="px-4 py-3 font-medium">Reinstated</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">{row.dimension_name || 'Unknown'}</td>
                            <td className="px-4 py-3">{row.issued_count}</td>
                            <td className="px-4 py-3">{row.active_count}</td>
                            <td className="px-4 py-3 text-rose-600">{row.early_lapse_count}</td>
                            <td className="px-4 py-3">{row.reinstatement_count}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
`,
    'PersistencyByAgencyTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencyByAgencyTable() {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/admin/persistency/agencies\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams]);

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Persistency by Agency</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-white text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Agency Name</th>
                        <th className="px-4 py-3 font-medium">Issued Policies</th>
                        <th className="px-4 py-3 font-medium">Active In-Force</th>
                        <th className="px-4 py-3 font-medium text-rose-600">Early Lapses</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">{row.dimension_name || 'Unknown'}</td>
                            <td className="px-4 py-3">{row.issued_count}</td>
                            <td className="px-4 py-3">{row.active_count}</td>
                            <td className="px-4 py-3 text-rose-600">{row.early_lapse_count}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
`,
    'PersistencyByCarrierTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function PersistencyByCarrierTable() {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/admin/persistency/carriers\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams]);

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Persistency by Carrier</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-white text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Carrier</th>
                        <th className="px-4 py-3 font-medium">Issued Policies</th>
                        <th className="px-4 py-3 font-medium">Active In-Force</th>
                        <th className="px-4 py-3 font-medium text-rose-600">Early Lapses</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">{row.dimension_name || 'Unknown'}</td>
                            <td className="px-4 py-3">{row.issued_count}</td>
                            <td className="px-4 py-3">{row.active_count}</td>
                            <td className="px-4 py-3 text-rose-600">{row.early_lapse_count}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
`,
    'EarlyLapseQueueTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

export function EarlyLapseQueueTable({ scope = 'admin' }: { scope?: 'admin' | 'agency' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/\${scope}/persistency/early-lapse\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Early Lapse Risk Queue (&lt;90 Days)</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-white text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Policy #</th>
                        <th className="px-4 py-3 font-medium">Agent</th>
                        <th className="px-4 py-3 font-medium">Issue Date</th>
                        <th className="px-4 py-3 font-medium">Lapse Date</th>
                        <th className="px-4 py-3 font-medium">Reason</th>
                        <th className="px-4 py-3 font-medium">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">{row.policy_number}</td>
                            <td className="px-4 py-3">{row.agent_first_name} {row.agent_last_name}</td>
                            <td className="px-4 py-3">{row.issue_date ? new Date(row.issue_date).toLocaleDateString() : '-'}</td>
                            <td className="px-4 py-3 text-rose-600">{row.lapse_date ? new Date(row.lapse_date).toLocaleDateString() : '-'}</td>
                            <td className="px-4 py-3 text-slate-500">{row.status_reason_code || '-'}</td>
                            <td className="px-4 py-3">
                                <Link href={\`/\${scope}/persistency/policies/\${row.id}\`} className="text-blue-600 hover:text-blue-800 text-xs font-medium">View Ledger</Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
`,
    'RetentionRiskQueueTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

export function RetentionRiskQueueTable({ scope = 'admin' }: { scope?: 'admin' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(\`/api/\${scope}/persistency/risk\${query ? '?' + query : ''}\`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Retention Risk Queue (NSF / Late Paid To)</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-white text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Policy #</th>
                        <th className="px-4 py-3 font-medium">Agent</th>
                        <th className="px-4 py-3 font-medium">Issue Date</th>
                        <th className="px-4 py-3 font-medium">Paid To Date</th>
                        <th className="px-4 py-3 font-medium">Current Status</th>
                        <th className="px-4 py-3 font-medium">Reason</th>
                        <th className="px-4 py-3 font-medium">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">{row.policy_number}</td>
                            <td className="px-4 py-3">{row.agent_first_name} {row.agent_last_name}</td>
                            <td className="px-4 py-3">{row.issue_date ? new Date(row.issue_date).toLocaleDateString() : '-'}</td>
                            <td className="px-4 py-3 text-amber-600 font-medium">{row.paid_to_date ? new Date(row.paid_to_date).toLocaleDateString() : '-'}</td>
                            <td className="px-4 py-3">{row.retention_status}</td>
                            <td className="px-4 py-3 text-slate-500">{row.status_reason_code || '-'}</td>
                            <td className="px-4 py-3">
                                <Link href={\`/\${scope}/persistency/policies/\${row.id}\`} className="text-blue-600 hover:text-blue-800 text-xs font-medium">View Ledger</Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
`,
    'PersistencyFilters.tsx': `'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

export function PersistencyFilters() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    
    const [filters, setFilters] = useState<any>({});

    useEffect(() => {
        const current: any = {};
        searchParams.forEach((value, key) => { current[key] = value; });
        setFilters(current);
    }, [searchParams]);

    const handleChange = (k: string, v: string) => {
        const newFilters = { ...filters, [k]: v };
        if (!v) delete newFilters[k];
        setFilters(newFilters);

        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(newFilters)) {
            if (value !== '' && value !== undefined) params.set(key, value as string);
        }
        router.push(\`\${pathname}?\${params.toString()}\`);
    };

    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Issue Date From</label>
                    <input type="date" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.issue_date_from || ''} onChange={e => handleChange('issue_date_from', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Issue Date To</label>
                    <input type="date" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.issue_date_to || ''} onChange={e => handleChange('issue_date_to', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Carrier ID</label>
                    <input type="text" placeholder="Carrier UUID" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.carrier_id || ''} onChange={e => handleChange('carrier_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Org ID</label>
                    <input type="text" placeholder="Organization UUID" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.organization_id || ''} onChange={e => handleChange('organization_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Agent ID</label>
                    <input type="text" placeholder="Agent UUID" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.agent_id || ''} onChange={e => handleChange('agent_id', e.target.value)} />
                </div>
            </div>
        </div>
    );
}
`,
    'PolicyPersistencyTimeline.tsx': `'use client';
import { useEffect, useState } from 'react';

export function PolicyPersistencyTimeline({ policyId, scope = 'admin' }: { policyId: string, scope?: 'admin' | 'agency' | 'agent' }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(\`/api/\${scope}/persistency/policies/\${policyId}\`)
            .then(r => r.json())
            .then(d => { setData(d.data); setLoading(false); });
    }, [policyId, scope]);

    if (loading) return <div className="h-64 bg-slate-50 border rounded-xl animate-pulse"></div>;
    if (!data) return <div className="text-red-500">Failed to load timeline</div>;

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl border shadow-sm">
                <h3 className="font-semibold text-slate-900 mb-4">Current Retention State</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div><div className="text-xs text-slate-500">Status</div><div className="font-medium">{data.policy.retention_status || 'UNKNOWN'}</div></div>
                    <div><div className="text-xs text-slate-500">Issue Date</div><div className="font-medium">{data.policy.issue_date ? new Date(data.policy.issue_date).toLocaleDateString() : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Paid To Date</div><div className="font-medium">{data.policy.paid_to_date ? new Date(data.policy.paid_to_date).toLocaleDateString() : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Lapse Date</div><div className="font-medium text-rose-600">{data.policy.lapse_date ? new Date(data.policy.lapse_date).toLocaleDateString() : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Cancel Date</div><div className="font-medium text-rose-600">{data.policy.cancel_date ? new Date(data.policy.cancel_date).toLocaleDateString() : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Reinstatement Date</div><div className="font-medium text-emerald-600">{data.policy.reinstatement_date ? new Date(data.policy.reinstatement_date).toLocaleDateString() : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Reason Code</div><div className="font-medium">{data.policy.status_reason_code || '-'}</div></div>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 border-b bg-slate-50"><h3 className="font-semibold text-slate-900">Lifecycle Audit Ledger</h3></div>
                <table className="w-full text-sm text-left">
                    <thead className="bg-white text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Effective Date</th>
                            <th className="px-4 py-3 font-medium">Recorded At</th>
                            <th className="px-4 py-3 font-medium">Operator</th>
                            <th className="px-4 py-3 font-medium">Transition</th>
                            <th className="px-4 py-3 font-medium">Source</th>
                            <th className="px-4 py-3 font-medium">Reason</th>
                            <th className="px-4 py-3 font-medium">Note</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.history.map((row: any, i: number) => (
                            <tr key={i} className="hover:bg-slate-50">
                                <td className="px-4 py-3 font-medium text-slate-900">{new Date(row.effective_at).toLocaleDateString()}</td>
                                <td className="px-4 py-3 text-xs text-slate-500">{new Date(row.recorded_at).toLocaleString()}</td>
                                <td className="px-4 py-3 text-slate-700">{row.recorded_by_email || 'SYSTEM'}</td>
                                <td className="px-4 py-3 font-medium">
                                    <span className="text-slate-400">{row.previous_status || 'NONE'}</span> &rarr; <span className="text-slate-900">{row.new_status}</span>
                                </td>
                                <td className="px-4 py-3 text-slate-500 text-xs">{row.source_type}</td>
                                <td className="px-4 py-3 text-rose-700 text-xs font-mono">{row.status_reason_code || '-'}</td>
                                <td className="px-4 py-3 text-slate-600 italic text-xs max-w-xs truncate" title={row.status_note}>{row.status_note ? \`"\${row.status_note}"\` : '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
`
};

for (const [filename, content] of Object.entries(components)) {
    const fullPath = path.join(process.cwd(), 'components', 'persistency', filename);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content);
    console.log('Created', filename);
}
