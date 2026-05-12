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

    if (loading) return <div className="h-32 bg-slate-50 border rounded-xl flex items-center justify-center text-slate-400">Loading...</div>;

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Policy</th>
                            <th className="px-4 py-3 font-medium">Carrier</th>
                            <th className="px-4 py-3 font-medium">Agent</th>
                            <th className="px-4 py-3 font-medium">Current Status</th>
                            <th className="px-4 py-3 font-medium">Last Updated</th>
                            <th className="px-4 py-3 font-medium text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                                <td className="px-4 py-3">
                                    <div className="font-medium text-slate-900">{row.policy_number || 'Unknown'}</div>
                                    <div className="text-xs font-mono text-slate-400">{row.id.split('-')[0]}...</div>
                                </td>
                                <td className="px-4 py-3 text-slate-600">{row.carrier_name || row.carrier_id}</td>
                                <td className="px-4 py-3 text-slate-600">{row.agent_first_name} {row.agent_last_name}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-0.5 rounded text-xs font-medium border ${
                                        row.commission_status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                        row.commission_status === 'CHARGEBACK' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                        'bg-amber-50 text-amber-700 border-amber-100'
                                    }`}>
                                        {row.commission_status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-slate-500 text-xs">
                                    {row.commission_status_updated_at ? new Date(row.commission_status_updated_at).toLocaleString() : 'Never'}
                                </td>
                                <td className="px-4 py-3 text-right space-x-3">
                                    <Link href={`/admin/finance/commission-status/${row.id}`} className="text-slate-600 hover:text-slate-800 font-medium text-xs">
                                        View History
                                    </Link>
                                    <button onClick={() => setSelectedRecord(row)} className="text-blue-600 hover:text-blue-800 font-medium text-xs">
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