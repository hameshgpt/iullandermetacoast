'use client';
import { useEffect, useState } from 'react';
import { RunRepairActionDrawer } from './RunRepairActionDrawer';
import { useSearchParams } from 'next/navigation';

export function GenericExceptionTable({ endpoint }: { endpoint: string }) {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedException, setSelectedException] = useState<any>(null);

    const searchParams = useSearchParams();

    const load = () => {
        setLoading(true);
        const query = searchParams.toString();
        const url = query ? `${endpoint}?${query}` : endpoint;
        fetch(url).then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    };

    useEffect(() => { load(); }, [endpoint, searchParams]);

    if (loading) return <div className="h-32 bg-slate-800 rounded-xl border flex items-center justify-center text-slate-400">Loading...</div>;

    if (data.length === 0) return (
        <div className="bg-slate-900 border border-dashed rounded-xl p-8 text-center">
            <p className="text-slate-500">No exceptions found in this queue.</p>
        </div>
    );

    return (
        <div className="bg-slate-900 border rounded-xl overflow-hidden shadow-xl">
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-800 text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Reason Code</th>
                        <th className="px-4 py-3 font-medium">Entity Type</th>
                        <th className="px-4 py-3 font-medium">Entity ID</th>
                        <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3">
                                <span className="font-medium text-rose-400 bg-rose-900/30 px-2 py-0.5 rounded text-xs border border-rose-800/50">
                                    {row.reason_code}
                                </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">{row.target_entity_type}</td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.target_entity_id.split('-')[0]}...</td>
                            <td className="px-4 py-3 text-right">
                                <button onClick={() => setSelectedException(row)} className="text-blue-600 hover:text-blue-800 font-medium text-xs">
                                    Review & Repair
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {selectedException && (
                <RunRepairActionDrawer 
                    exception={selectedException} 
                    onClose={() => setSelectedException(null)}
                    onRefresh={load}
                />
            )}
        </div>
    );
}