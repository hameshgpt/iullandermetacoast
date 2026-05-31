'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function RepairHistoryTable() {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<any>(null);

    const searchParams = useSearchParams();

    useEffect(() => {
        const query = searchParams.toString();
        const url = query ? `/api/admin/ops/repairs?${query}` : '/api/admin/ops/repairs';
        fetch(url).then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    }, [searchParams]);

    if (loading) return <div className="h-64 bg-slate-800 rounded-xl border"></div>;

    return (
        <div className="bg-slate-900 border rounded-xl overflow-hidden shadow-xl flex flex-col">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-800 text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Timestamp</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium">Repair Type</th>
                            <th className="px-4 py-3 font-medium">Entity</th>
                            <th className="px-4 py-3 font-medium">Operator</th>
                            <th className="px-4 py-3 font-medium text-right">Details</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-800/40">
                                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{new Date(row.created_at).toLocaleString()}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-0.5 rounded text-xs font-medium border ${
                                        row.status === 'SUCCEEDED' ? 'bg-emerald-900/30 text-emerald-400 border-emerald-800/50' :
                                        row.status === 'FAILED' ? 'bg-rose-900/30 text-rose-400 border-rose-800/50' :
                                        'bg-amber-900/30 text-amber-300 border-amber-800/50'
                                    }`}>
                                        {row.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-300">{row.repair_type}</td>
                                <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.target_entity_type}</td>
                                <td className="px-4 py-3 text-slate-600">{row.operator_email || 'Unknown'}</td>
                                <td className="px-4 py-3 text-right">
                                    <button onClick={() => setSelected(row)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">View Snapshot</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            
            {selected && (
                <div className="fixed inset-y-0 right-0 w-1/3 bg-slate-900 shadow-2xl border-l flex flex-col z-50">
                    <div className="p-4 border-b flex justify-between items-center bg-slate-800">
                        <h3 className="font-semibold text-slate-100">Repair Audit Detail</h3>
                        <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">×</button>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto space-y-6">
                        <div>
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Operator Note</h4>
                            <p className="text-sm bg-slate-800 p-3 rounded border text-slate-300 italic">&quot;{selected.note}&quot;</p>
                        </div>
                        {selected.error_message && (
                            <div>
                                <h4 className="text-xs font-semibold text-rose-400 uppercase tracking-wider mb-2">Error</h4>
                                <p className="text-sm bg-rose-900/30 p-3 rounded border border-rose-800/50 text-rose-400">{selected.error_message}</p>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Before Snapshot</h4>
                                <pre className="text-xs bg-slate-900 text-slate-300 p-3 rounded overflow-x-auto">
                                    {JSON.stringify(selected.before_snapshot, null, 2) || 'null'}
                                </pre>
                            </div>
                            <div>
                                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">After / Result</h4>
                                <pre className="text-xs bg-slate-900 text-emerald-400 p-3 rounded overflow-x-auto">
                                    {JSON.stringify(selected.after_snapshot || selected.result_payload, null, 2) || 'null'}
                                </pre>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}