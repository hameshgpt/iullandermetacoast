'use client';
import { useEffect, useState } from 'react';

export function PolicyPersistencyTimeline({ policyId, scope = 'admin' }: { policyId: string, scope?: 'admin' | 'agency' | 'agent' }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`/api/${scope}/persistency/policies/${policyId}`)
            .then(r => r.json())
            .then(d => { setData(d.data); setLoading(false); });
    }, [policyId, scope]);

    if (loading) return <div className="h-64 bg-slate-800 border rounded-xl animate-pulse"></div>;
    if (!data) return <div className="text-rose-400">Failed to load timeline</div>;

    return (
        <div className="space-y-6">
            <div className="bg-slate-900 p-6 rounded-xl border shadow-xl">
                <h3 className="font-semibold text-slate-100 mb-4">Current Retention State</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div><div className="text-xs text-slate-500">Status</div><div className="font-medium">{data.policy.retention_status || 'UNKNOWN'}</div></div>
                    <div><div className="text-xs text-slate-500">Issue Date</div><div className="font-medium">{data.policy.issue_date ? new Date(data.policy.issue_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Paid To Date</div><div className="font-medium">{data.policy.paid_to_date ? new Date(data.policy.paid_to_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Lapse Date</div><div className="font-medium text-rose-600">{data.policy.lapse_date ? new Date(data.policy.lapse_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Cancel Date</div><div className="font-medium text-rose-600">{data.policy.cancel_date ? new Date(data.policy.cancel_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Reinstatement Date</div><div className="font-medium text-emerald-400">{data.policy.reinstatement_date ? new Date(data.policy.reinstatement_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</div></div>
                    <div><div className="text-xs text-slate-500">Reason Code</div><div className="font-medium">{data.policy.status_reason_code || '-'}</div></div>
                </div>
            </div>

            <div className="bg-slate-900 border rounded-xl overflow-hidden shadow-xl">
                <div className="px-4 py-3 border-b bg-slate-800"><h3 className="font-semibold text-slate-100">Lifecycle Audit Ledger</h3></div>
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-900 text-slate-500 border-b">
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
                            <tr key={i} className="hover:bg-slate-800/40">
                                <td className="px-4 py-3 font-medium text-slate-100">{new Date(row.effective_at).toLocaleDateString('en-US', { timeZone: 'America/New_York' })}</td>
                                <td className="px-4 py-3 text-xs text-slate-500">{new Date(row.recorded_at).toLocaleString()}</td>
                                <td className="px-4 py-3 text-slate-300">{row.recorded_by_email || 'SYSTEM'}</td>
                                <td className="px-4 py-3 font-medium">
                                    <span className="text-slate-400">{row.previous_status || 'NONE'}</span> &rarr; <span className="text-slate-100">{row.new_status}</span>
                                </td>
                                <td className="px-4 py-3 text-slate-500 text-xs">{row.source_type}</td>
                                <td className="px-4 py-3 text-rose-700 text-xs font-mono">{row.status_reason_code || '-'}</td>
                                <td className="px-4 py-3 text-slate-600 italic text-xs max-w-xs truncate" title={row.status_note}>{row.status_note ? `"${row.status_note}"` : '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
