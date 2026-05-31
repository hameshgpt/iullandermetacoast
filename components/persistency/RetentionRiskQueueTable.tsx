'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

export function RetentionRiskQueueTable({ scope = 'admin' }: { scope?: 'admin' }) {
    const [data, setData] = useState<any[]>([]);
    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        fetch(`/api/${scope}/persistency/risk${query ? '?' + query : ''}`).then(r => r.json()).then(d => setData(d.data || []));
    }, [searchParams, scope]);

    return (
        <div className="bg-slate-900 border rounded-xl overflow-hidden shadow-xl mb-6">
            <div className="px-4 py-3 border-b bg-slate-800"><h3 className="font-semibold text-slate-100">Retention Risk Queue (NSF / Late Paid To)</h3></div>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-900 text-slate-500 border-b">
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
                        <tr key={i} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-medium text-slate-100">{row.policy_number}</td>
                            <td className="px-4 py-3">{row.agent_first_name} {row.agent_last_name}</td>
                            <td className="px-4 py-3">{row.issue_date ? new Date(row.issue_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</td>
                            <td className="px-4 py-3 text-amber-300 font-medium">{row.paid_to_date ? new Date(row.paid_to_date).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '-'}</td>
                            <td className="px-4 py-3">{row.retention_status}</td>
                            <td className="px-4 py-3 text-slate-500">{row.status_reason_code || '-'}</td>
                            <td className="px-4 py-3">
                                <Link href={`/${scope}/persistency/policies/${row.id}`} className="text-blue-600 hover:text-blue-800 text-xs font-medium">View Ledger</Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
