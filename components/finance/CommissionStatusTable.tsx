'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UpdateCommissionStatusDrawer } from './UpdateCommissionStatusDrawer';
import Link from 'next/link';

export function CommissionStatusTable() {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedRecord, setSelectedRecord] = useState<any>(null);
    const searchParams = useSearchParams();

    const load = () => {
        setLoading(true);
        const query = searchParams.toString();
        const url = query ? `/api/admin/finance/commission-status?${query}` : '/api/admin/finance/commission-status';
        fetch(url).then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    };

    useEffect(() => { load(); }, [searchParams]);

    if (loading) return <div className="h-32 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-center text-slate-400">Loading...</div>;

    return (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
                        <tr>
                            <th className="px-4 py-3 font-medium">Policy</th>
                            <th className="px-4 py-3 font-medium">Carrier</th>
                            <th className="px-4 py-3 font-medium">Agent</th>
                            <th className="px-4 py-3 font-medium">Current Status</th>
                            <th className="px-4 py-3 font-medium">Last Updated</th>
                            <th className="px-4 py-3 font-medium text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                                <td className="px-4 py-3">
                                    <div className="font-medium text-slate-200">{row.policy_number || 'Unknown'}</div>
                                    <div className="text-xs font-mono text-slate-500">{row.id.split('-')[0]}...</div>
                                </td>
                                <td className="px-4 py-3 text-slate-300">{row.carrier_name || row.carrier_id}</td>
                                <td className="px-4 py-3 text-slate-300">{row.agent_first_name} {row.agent_last_name}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-0.5 rounded text-xs font-medium border ${
                                        row.commission_status === 'PAID' ? 'bg-emerald-900/40 text-emerald-400 border-emerald-800' :
                                        row.commission_status === 'CHARGEBACK' ? 'bg-rose-900/40 text-rose-400 border-rose-800' :
                                        'bg-amber-900/40 text-amber-300 border-amber-800'
                                    }`}>
                                        {row.commission_status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-slate-500 text-xs">
                                    {row.commission_status_updated_at ? new Date(row.commission_status_updated_at).toLocaleString() : 'Never'}
                                </td>
                                <td className="px-4 py-3 text-right space-x-3">
                                    <Link href={`/admin/finance/commission-status/${row.id}`} className="text-slate-400 hover:text-slate-200 font-medium text-xs transition-colors">
                                        View History
                                    </Link>
                                    <button onClick={() => setSelectedRecord(row)} className="text-blue-400 hover:text-blue-300 font-medium text-xs transition-colors">
                                        Update Status
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {selectedRecord && (
                <UpdateCommissionStatusDrawer
                    record={selectedRecord}
                    onClose={() => setSelectedRecord(null)}
                    onRefresh={load}
                />
            )}
        </div>
    );
}